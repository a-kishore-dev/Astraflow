import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import { Pool } from "pg";
import type { NodeExecutor } from "@/features/executions/types";
import { databaseQueryChannel } from "@/inngest/channels/database-query";

Handlebars.registerHelper("json", (context) => {
  return new Handlebars.SafeString(JSON.stringify(context, null, 2));
});

type DatabaseQueryData = {
  variableName?: string;
  query?: string;
  connectionString?: string;
};

/**
 * Parse postgres connection string without using URL constructor
 * (URL API doesn't reliably handle postgresql:// protocol)
 */
const parsePostgresUrl = (connectionString: string) => {
  const match = connectionString.match(
    /^(postgresql|postgres):\/\/([^:]+):(.+)@([^/?]+)(\/[^?]*)?(\?.*)?$/i,
  );
  if (!match) return null;
  return {
    protocol: match[1],
    username: match[2],
    password: match[3],
    host: match[4],
    path: match[5] || "/",
    query: match[6] || "",
  };
};

const setQueryParam = (queryString: string, key: string, value: string) => {
  const params = new URLSearchParams(queryString.replace(/^\?/, ""));
  params.set(key, value);
  return "?" + params.toString();
};

const deleteQueryParam = (queryString: string, key: string) => {
  const params = new URLSearchParams(queryString.replace(/^\?/, ""));
  params.delete(key);
  const result = params.toString();
  return result ? "?" + result : "";
};

type DbProvider = "neon" | "supabase_pooler" | "supabase_direct" | "other";

const detectProvider = (host: string): DbProvider => {
  if (host.includes("neon.tech")) return "neon";
  if (host.includes("pooler.supabase.com")) return "supabase_pooler";
  if (host.includes("supabase.co")) return "supabase_direct";
  return "other";
};

const prepareConnectionString = (connectionString: string) => {
  const parsed = parsePostgresUrl(connectionString);
  if (!parsed) return { connectionString, provider: "other" as DbProvider };

  const { protocol, username, password, host, path } = parsed;
  let { query } = parsed;

  const encodedPassword = encodeURIComponent(password);
  const provider = detectProvider(host);

  if (provider === "neon") {
    // Neon requires SSL but we handle cert via Pool ssl config,
    // so set sslmode=require in the string and let Pool ssl override the cert check
    query = setQueryParam(query, "sslmode", "require");
    query = deleteQueryParam(query, "channel_binding"); // channel_binding causes issues
  } else if (provider === "supabase_pooler") {
    // Supabase pooler: disable SSL entirely — pooler handles it
    query = setQueryParam(query, "sslmode", "disable");
  } else if (provider === "supabase_direct") {
    if (!query.includes("sslmode")) {
      query = setQueryParam(query, "sslmode", "require");
    }
  }

  return {
    connectionString: `${protocol}://${username}:${encodedPassword}@${host}${path}${query}`,
    provider,
  };
};

export const databaseQueryExecutor: NodeExecutor<DatabaseQueryData> = async ({
  data,
  context,
  nodeId,
  step,
  publish,
}) => {
  await publish(databaseQueryChannel().status({ nodeId, status: "loading" }));

  if (!data.query) {
    await publish(databaseQueryChannel().status({ nodeId, status: "error" }));
    throw new NonRetriableError("Database Query node: query is required");
  }

  if (!data.connectionString) {
    await publish(databaseQueryChannel().status({ nodeId, status: "error" }));
    throw new NonRetriableError(
      "Database Query node: connection string is required.",
    );
  }

  const query = Handlebars.compile(data.query)(context);
  if (!query.trim()) {
    await publish(databaseQueryChannel().status({ nodeId, status: "error" }));
    const availableVariables = Object.keys(context).join(", ");
    throw new NonRetriableError(
      `Database Query node: compiled query is empty. Available context keys: ${availableVariables || "none"}`,
    );
  }

  const result = await step.run(`database-query-${nodeId}`, async () => {
    let connectionString = data.connectionString!;
    let provider: DbProvider = "other";

    try {
      const prepared = prepareConnectionString(connectionString);
      connectionString = prepared.connectionString;
      provider = prepared.provider;
    } catch {
      // Use original if preparation fails
    }

    // SSL config per provider:
    // - neon: SSL on, but skip cert chain validation (rejectUnauthorized: false)
    // - supabase_pooler: SSL off (pooler handles it, sslmode=disable in string)
    // - supabase_direct / other: SSL on, skip self-signed cert errors
    const sslConfig =
      provider === "supabase_pooler"
        ? false
        : {
            rejectUnauthorized: false,
            // Skip hostname + cert chain check entirely
            checkServerIdentity: () => undefined,
          };

    const pool = new Pool({
      connectionString,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 10000,
      statement_timeout: 30000,
      max: 1,
      min: 0,
      ssl: sslConfig,
    });

    try {
      const res = await pool.query(query);
      return {
        success: true,
        query,
        results: res.rows,
        rowCount: res.rowCount || 0,
        executedAt: new Date().toISOString(),
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);

      let friendly = msg;
      if (msg.includes("ENOTFOUND") || msg.includes("getaddrinfo")) {
        friendly = `DNS resolution failed. Verify the hostname is correct: ${msg}`;
      } else if (msg.includes("ECONNREFUSED")) {
        friendly = `Connection refused. Verify host and port: ${msg}`;
      } else if (msg.includes("SSL") || msg.includes("certificate")) {
        friendly = `SSL error: ${msg}`;
      } else if (msg.includes("ETIMEDOUT") || msg.includes("timeout")) {
        friendly = `Connection timeout. The server is not responding: ${msg}`;
      } else if (msg.includes("password authentication")) {
        friendly = `Authentication failed. Check your username and password: ${msg}`;
      } else if (msg.includes("insecure")) {
        friendly = `Insecure connection rejected by server. SSL is required: ${msg}`;
      }

      throw new NonRetriableError(
        `Database Query execution failed: ${friendly}`,
      );
    } finally {
      await pool.end();
    }
  });

  await publish(databaseQueryChannel().status({ nodeId, status: "success" }));

  const variableName = data.variableName || "queryResult";
  return { ...context, [variableName]: result };
};

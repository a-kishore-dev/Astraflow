/**
 * Credential Type Definitions
 * Define the value structure for each credential type
 */

export type SMTPCredentialValue = {
  user: string;
  pass: string;
};

export type APIKeyCredentialValue = string;

export type CredentialValue = SMTPCredentialValue | APIKeyCredentialValue;

/**
 * Helper function to parse SMTP credential value
 */
export function parseSMTPCredential(value: string): SMTPCredentialValue {
  try {
    return JSON.parse(value) as SMTPCredentialValue;
  } catch (error) {
    throw new Error(
      "Invalid SMTP credential format. Expected JSON with user and pass fields.",
    );
  }
}

/**
 * Helper function to validate SMTP credential structure
 */
export function validateSMTPCredential(
  config: unknown,
): config is SMTPCredentialValue {
  if (typeof config !== "object" || config === null) return false;
  const c = config as Record<string, unknown>;
  return typeof c.user === "string" && typeof c.pass === "string";
}

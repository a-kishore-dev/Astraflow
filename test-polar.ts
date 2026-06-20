// test-polar.ts
import { Polar } from "@polar-sh/sdk";

const client = new Polar({
  accessToken: "polar_oat_EgjviIGYrk8gosAEwjpdZu5ROWdskpZAZGJb83yhq3c",
  server: "sandbox",
});

async function main() {
  const products = await client.products.list({});
  console.log("Products:", JSON.stringify(products, null, 2));
}

main().catch(console.error);

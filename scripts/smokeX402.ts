process.env.PORT = process.env.PORT ?? "4022";
process.env.X402_PAYMENT_MODE = "testnet";
process.env.X402_PAY_TO_EVM =
  process.env.X402_PAY_TO_EVM ?? "0x000000000000000000000000000000000000dEaD";
process.env.X402_FACILITATOR_URL =
  process.env.X402_FACILITATOR_URL ?? "https://x402.org/facilitator";
process.argv.push("--expect-payment-required");
await import("./smoke.js");

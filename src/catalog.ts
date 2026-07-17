import { services } from "./services/index.js";
import type { AnyServiceDefinition, PaymentConfig, PublicServiceCatalogItem } from "./types.js";

export function getServicePriceUsd(
  service: Pick<AnyServiceDefinition, "priceEnvVar" | "defaultPriceUsd">,
  env: NodeJS.ProcessEnv = process.env
): string {
  const candidate = env[service.priceEnvVar] ?? env.X402_DEFAULT_PRICE_USD ?? service.defaultPriceUsd;
  return normalizePrice(candidate, service.defaultPriceUsd);
}

export function createCatalog(
  env: NodeJS.ProcessEnv = process.env
): PublicServiceCatalogItem[] {
  return services.map((service) => ({
    id: service.id,
    title: service.title,
    summary: service.summary,
    description: service.description,
    sourceProduct: service.sourceProduct,
    sourceRepo: service.sourceRepo,
    method: "POST",
    path: service.path,
    priceUsd: getServicePriceUsd(service, env),
    inputExample: service.sampleInput
  }));
}

export function getPaymentConfig(env: NodeJS.ProcessEnv = process.env): PaymentConfig {
  const mode = parsePaymentMode(env.X402_PAYMENT_MODE);
  const defaultFacilitatorUrl =
    mode === "mainnet"
      ? "https://api.cdp.coinbase.com/platform/v2/x402"
      : "https://x402.org/facilitator";

  return {
    mode,
    facilitatorUrl: env.X402_FACILITATOR_URL ?? defaultFacilitatorUrl,
    network: env.X402_NETWORK ?? "eip155:84532",
    payTo: env.X402_PAY_TO_EVM?.trim() || undefined,
    defaultPriceUsd: normalizePrice(env.X402_DEFAULT_PRICE_USD, "0.05")
  };
}

function parsePaymentMode(value: string | undefined): PaymentConfig["mode"] {
  if (value === "testnet" || value === "mainnet" || value === "mock") {
    return value;
  }
  return "mock";
}

function normalizePrice(value: string | undefined, fallback: string): string {
  if (!value) {
    return fallback;
  }

  const stripped = value.replace(/^\$/, "").trim();
  if (!/^\d+(?:\.\d{1,6})?$/.test(stripped)) {
    return fallback;
  }

  const numeric = Number(stripped);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return fallback;
  }

  return numeric.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
}

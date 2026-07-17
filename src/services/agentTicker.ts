import { z } from "zod";
import {
  AGENT_TICKER_DEFAULT_MAX_AGE_MS,
  AGENT_TICKER_MAX_BATCH,
  AGENT_TICKER_MAX_MAX_AGE_MS,
  AGENT_TICKER_MIN_MAX_AGE_MS,
  getAgentTickerEngine,
  isSupportedAssetReference,
  parseAssetReference,
  type AgentTickerResponse
} from "../agentTicker.js";
import type { ServiceDefinition } from "../types.js";

export const agentTickerInputSchema = z
  .object({
    assets: z
      .array(
        z
          .string()
          .min(2)
          .max(80)
          .refine(isSupportedAssetReference, {
            message: "Use a supported symbol, base:0x… address, or solana:… address."
          })
      )
      .min(1)
      .max(AGENT_TICKER_MAX_BATCH),
    maxAgeMs: z
      .number()
      .int()
      .min(AGENT_TICKER_MIN_MAX_AGE_MS)
      .max(AGENT_TICKER_MAX_MAX_AGE_MS)
      .default(AGENT_TICKER_DEFAULT_MAX_AGE_MS)
  })
  .strict()
  .superRefine((input, context) => {
    const canonical = input.assets.map((asset) => parseAssetReference(asset)?.canonical);
    const duplicate = canonical.find((value, index) => canonical.indexOf(value) !== index);
    if (duplicate) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["assets"],
        message: "Duplicate asset references are not allowed after normalization."
      });
    }
  });

type AgentTickerInput = z.infer<typeof agentTickerInputSchema>;

export const agentTickerService: ServiceDefinition<AgentTickerInput, AgentTickerResponse> = {
  id: "agent-ticker",
  path: "/api/v1/prices",
  operationId: "getAgentTickerPrices",
  title: "AgentTicker API",
  summary: "Refresh up to 50 current crypto prices with one x402 payment.",
  description:
    "Agent-native batch pricing for curated symbols and Base or Solana contract addresses. Returns compact USD prices only when at least 90% of requested assets have fresh, multi-source consensus.",
  sourceProduct: "AgentTicker",
  sourceRepo: "LuminaryLabs-Dev/x402Scan-Services",
  priceEnvVar: "X402_PRICE_AGENT_TICKER_USD",
  defaultPriceUsd: "0.005",
  responseMode: "direct",
  persistResult: false,
  inputSchema: agentTickerInputSchema,
  inputJsonSchema: {
    type: "object",
    additionalProperties: false,
    required: ["assets"],
    properties: {
      assets: {
        type: "array",
        minItems: 1,
        maxItems: AGENT_TICKER_MAX_BATCH,
        uniqueItems: true,
        items: {
          type: "string",
          description: "Curated symbol, base:0x… contract, or solana:… contract."
        }
      },
      maxAgeMs: {
        type: "integer",
        minimum: AGENT_TICKER_MIN_MAX_AGE_MS,
        maximum: AGENT_TICKER_MAX_MAX_AGE_MS,
        default: AGENT_TICKER_DEFAULT_MAX_AGE_MS
      }
    }
  },
  outputJsonSchema: {
    type: "object",
    additionalProperties: false,
    required: ["service", "requestId", "quoteCurrency", "asOf", "requested", "resolved", "quality", "items"],
    properties: {
      service: { type: "string", const: "agent-ticker" },
      requestId: { type: "string" },
      quoteCurrency: { type: "string", const: "USD" },
      asOf: { type: "string", format: "date-time" },
      requested: { type: "integer" },
      resolved: { type: "integer" },
      quality: {
        type: "object",
        required: ["resolvedRatio", "threshold", "maxAgeMs"],
        properties: {
          resolvedRatio: { type: "number", minimum: 0, maximum: 1 },
          threshold: { type: "number", minimum: 0, maximum: 1 },
          maxAgeMs: { type: "integer" }
        }
      },
      items: {
        type: "array",
        items: {
          oneOf: [
            {
              type: "object",
              required: [
                "ref",
                "status",
                "asset",
                "priceUsd",
                "observedAt",
                "ageMs",
                "sources",
                "sourceCount",
                "dispersionBps",
                "confidence"
              ],
              properties: {
                ref: { type: "string" },
                status: { type: "string", const: "ok" },
                asset: { type: "object" },
                priceUsd: { type: "string" },
                change24hPct: { type: "number" },
                observedAt: { type: "string", format: "date-time" },
                ageMs: { type: "integer", minimum: 0 },
                sources: { type: "array", items: { type: "string" } },
                sourceCount: { type: "integer", minimum: 2 },
                dispersionBps: { type: "number", minimum: 0 },
                confidence: { type: "string", enum: ["high", "medium"] }
              }
            },
            {
              type: "object",
              required: ["ref", "status", "code"],
              properties: {
                ref: { type: "string" },
                status: { type: "string", const: "unresolved" },
                code: {
                  type: "string",
                  enum: [
                    "insufficient_sources",
                    "stale_sources",
                    "excessive_dispersion",
                    "provider_unavailable"
                  ]
                }
              }
            }
          ]
        }
      }
    }
  },
  sampleInput: {
    assets: ["BTC", "ETH", "SOL"],
    maxAgeMs: AGENT_TICKER_DEFAULT_MAX_AGE_MS
  },
  outputExample: {
    service: "agent-ticker",
    requestId: "agent-ticker-example",
    quoteCurrency: "USD",
    asOf: "2026-07-17T00:00:00.000Z",
    requested: 3,
    resolved: 3,
    quality: { resolvedRatio: 1, threshold: 0.9, maxAgeMs: 30_000 },
    items: [
      {
        ref: "BTC",
        status: "ok",
        asset: { symbol: "BTC", name: "Bitcoin" },
        priceUsd: "64000.12",
        change24hPct: 1.25,
        observedAt: "2026-07-16T23:59:59.000Z",
        ageMs: 1000,
        sources: ["coingecko", "pyth"],
        sourceCount: 2,
        dispersionBps: 4.2,
        confidence: "medium"
      }
    ]
  },
  async build({ input, runId, createdAt, runtime }) {
    const result = await getAgentTickerEngine(runtime).getPrices(input, runId, createdAt);
    return { result };
  }
};

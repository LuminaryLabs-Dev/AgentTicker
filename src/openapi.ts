import { createCatalog, getPaymentConfig, getServicePriceUsd } from "./catalog.js";
import { services } from "./services/index.js";
import type { AnyServiceDefinition, JsonSchema } from "./types.js";

export function createOpenApiDocument(env: NodeJS.ProcessEnv = process.env): Record<string, unknown> {
  const publicBaseUrl = env.PUBLIC_BASE_URL ?? "http://127.0.0.1:4021";
  const paymentConfig = getPaymentConfig(env);

  return {
    openapi: "3.1.0",
    info: {
      title: "x402Scan Services",
      version: "0.1.0",
      description:
        "Six Luminary Labs x402-paid agent services for sourcing, research, repo audit, domain extraction, image review, and compact live crypto prices.",
      contact: {
        name: "Luminary Labs",
        url: "https://github.com/LuminaryLabs-Dev/x402Scan-Services"
      },
      "x-guidance":
        "Use /catalog to inspect services, then POST JSON to the paid /api/v1 routes. In mock mode calls are free; in x402 modes unauthenticated calls return 402 Payment Required."
    },
    servers: [{ url: publicBaseUrl }],
    "x-discovery": {
      ownershipProofs: []
    },
    paths: {
      "/": {
        get: {
          operationId: "getLanding",
          summary: "Human-readable landing page",
          security: [],
          responses: {
            "200": { description: "HTML landing page" }
          }
        }
      },
      "/health": {
        get: {
          operationId: "getHealth",
          summary: "Health check",
          security: [],
          responses: {
            "200": {
              description: "Health status",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["ok", "serviceCount", "paymentMode"],
                    properties: {
                      ok: { type: "boolean" },
                      serviceCount: { type: "number" },
                      paymentMode: { type: "string" }
                    }
                  }
                }
              }
            }
          }
        }
      },
      "/health/agent-ticker": {
        get: {
          operationId: "getAgentTickerHealth",
          summary: "Inspect AgentTicker provider and cache health",
          security: [],
          responses: {
            "200": { description: "AgentTicker has at least two configured providers" },
            "503": { description: "AgentTicker provider configuration is incomplete" }
          }
        }
      },
      "/catalog": {
        get: {
          operationId: "getCatalog",
          summary: "List available paid services",
          security: [],
          responses: {
            "200": {
              description: "Service catalog",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["services"],
                    properties: {
                      services: { type: "array", items: { type: "object" } }
                    }
                  },
                  example: { services: createCatalog(env) }
                }
              }
            }
          }
        }
      },
      ...Object.fromEntries(
        services.map((service) => [service.path, paidPath(service, paymentConfig.network, env)])
      )
    },
    components: {
      schemas: {
        ServicePacket: servicePacketSchema(),
        ...Object.fromEntries(
          services.flatMap((service) => [
            [`${service.operationId}Input`, service.inputJsonSchema],
            [`${service.operationId}Result`, service.outputJsonSchema]
          ])
        )
      }
    }
  };
}

function paidPath(
  service: AnyServiceDefinition,
  network: string,
  env: NodeJS.ProcessEnv
): Record<string, unknown> {
  const priceUsd = getServicePriceUsd(service, env);
  const directResponse = service.responseMode === "direct";

  return {
    post: {
      operationId: service.operationId,
      summary: service.summary,
      description: service.description,
      tags: [service.sourceProduct],
      "x-payment-info": {
        protocols: [{ x402: {} }],
        price: { mode: "fixed", currency: "USD", amount: Number(priceUsd).toFixed(6) },
        network
      },
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: service.inputJsonSchema,
            example: service.sampleInput
          }
        }
      },
      responses: {
        "200": {
          description: directResponse ? "Direct service response" : "Service packet",
          content: {
            "application/json": {
              schema: directResponse
                ? service.outputJsonSchema
                : servicePacketSchema(service.outputJsonSchema),
              example: directResponse
                ? service.outputExample
                : {
                service: service.id,
                runId: `${service.id}-example`,
                createdAt: "2026-07-02T00:00:00.000Z",
                result: {},
                markdown: `# ${service.title}`,
                nextActions: ["Inspect the result packet."],
                proof: {
                  sourceProduct: service.sourceProduct,
                  sourceRepo: service.sourceRepo,
                  distilledFrom: "small deterministic service contract",
                  inputHash: "sha256:example",
                  artifactPath: `data/runs/${service.id}/example/packet.json`,
                  version: "0.1.0"
                },
                payment: {
                  mode: "mock",
                  status: "not_charged",
                  priceUsd,
                  network
                }
                  }
            }
          }
        },
        "400": { description: "Invalid JSON input" },
        "402": { description: "Payment Required" },
        "500": { description: "Unexpected service error" }
      }
    }
  };
}

function servicePacketSchema(resultSchema: JsonSchema = { type: "object" }): JsonSchema {
  return {
    type: "object",
    required: ["service", "runId", "createdAt", "result", "markdown", "nextActions", "proof", "payment"],
    properties: {
      service: { type: "string" },
      runId: { type: "string" },
      createdAt: { type: "string", format: "date-time" },
      result: resultSchema,
      markdown: { type: "string" },
      nextActions: { type: "array", items: { type: "string" } },
      proof: {
        type: "object",
        required: [
          "sourceProduct",
          "sourceRepo",
          "distilledFrom",
          "inputHash",
          "artifactPath",
          "version"
        ],
        properties: {
          sourceProduct: { type: "string" },
          sourceRepo: { type: "string" },
          distilledFrom: { type: "string" },
          inputHash: { type: "string" },
          artifactPath: { type: "string" },
          version: { type: "string" }
        }
      },
      payment: {
        type: "object",
        required: ["mode", "status", "priceUsd", "network"],
        properties: {
          mode: { type: "string" },
          status: { type: "string" },
          priceUsd: { type: "string" },
          network: { type: "string" }
        }
      }
    }
  };
}

import type { RequestHandler } from "express";
import { paymentMiddleware } from "@x402/express";
import { HTTPFacilitatorClient, x402ResourceServer } from "@x402/core/server";
import type { RoutesConfig } from "@x402/core/server";
import type { Network } from "@x402/core/types";
import { registerExactEvmScheme } from "@x402/evm/exact/server";
import { getServicePriceUsd } from "./catalog.js";
import type { AnyServiceDefinition, PaymentConfig, PaymentSummary } from "./types.js";

export function createPaymentSummary(
  service: AnyServiceDefinition,
  config: PaymentConfig,
  env: NodeJS.ProcessEnv = process.env
): PaymentSummary {
  return {
    mode: config.mode,
    status: config.mode === "mock" ? "not_charged" : "paid",
    priceUsd: getServicePriceUsd(service, env),
    network: config.network
  };
}

export function createPaymentMiddleware(
  services: AnyServiceDefinition[],
  config: PaymentConfig,
  env: NodeJS.ProcessEnv = process.env
): RequestHandler {
  if (config.mode === "mock") {
    return mockPaymentMiddleware(services, config, env);
  }

  if (!config.payTo) {
    throw new Error("X402_PAY_TO_EVM is required when X402_PAYMENT_MODE is testnet or mainnet.");
  }

  const payTo = config.payTo;
  const routeConfig = Object.fromEntries(
    services.map((service) => [
      `POST ${service.path}`,
      {
        accepts: [
          {
            scheme: "exact",
            price: `$${getServicePriceUsd(service, env)}`,
            network: config.network,
            payTo
          }
        ],
        resource: service.path,
        description: service.description,
        mimeType: "application/json",
        unpaidResponseBody: () => ({
          contentType: "application/json",
          body: {
            error: "payment_required",
            service: service.id,
            summary: service.summary,
            schema: {
              input: service.inputJsonSchema,
              output: service.outputJsonSchema
            }
          }
        }),
        extensions: {
          bazaar: createBazaarExtension(service)
        }
      }
    ])
  ) as RoutesConfig;

  const facilitator = new HTTPFacilitatorClient({
    url: config.facilitatorUrl
  });
  const server = registerExactEvmScheme(new x402ResourceServer(facilitator), {
    networks: [config.network as Network]
  });

  return paymentMiddleware(routeConfig, server) as RequestHandler;
}

function createBazaarExtension(service: AnyServiceDefinition): Record<string, unknown> {
  const packetExample = {
    service: service.id,
    runId: `${service.id}-example`,
    createdAt: "2026-07-03T00:00:00.000Z",
    result: {},
    markdown: `# ${service.title}`,
    nextActions: ["Inspect the returned packet."],
    proof: {
      sourceProduct: service.sourceProduct,
      sourceRepo: service.sourceRepo,
      distilledFrom: "small deterministic service contract",
      inputHash: "sha256:example",
      artifactPath: `data/runs/${service.id}/example/packet.json`,
      version: "0.1.0"
    },
    payment: {
      mode: "testnet",
      status: "paid",
      priceUsd: service.defaultPriceUsd,
      network: "eip155:84532"
    }
  };
  const packetSchema = {
    type: "object",
    required: ["service", "runId", "createdAt", "result", "markdown", "nextActions", "proof", "payment"],
    properties: {
      service: { type: "string" },
      runId: { type: "string" },
      createdAt: { type: "string", format: "date-time" },
      result: service.outputJsonSchema,
      markdown: { type: "string" },
      nextActions: { type: "array", items: { type: "string" } },
      proof: { type: "object" },
      payment: { type: "object" }
    }
  };
  const directResponse = service.responseMode === "direct";
  return {
    description: service.description,
    info: {
      input: {
        type: "http",
        method: "POST",
        bodyType: "json",
        body: service.sampleInput,
        inputSchema: service.inputJsonSchema
      },
      output: {
        type: "json",
        example: directResponse ? service.outputExample ?? {} : packetExample,
        schema: directResponse ? service.outputJsonSchema : packetSchema
      }
    },
    schema: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: {
        input: {
          type: "object",
          properties: {
            type: { const: "http" },
            method: { enum: ["POST"] },
            bodyType: { enum: ["json"] },
            body: service.inputJsonSchema,
            inputSchema: { type: "object" }
          },
          required: ["type", "method", "bodyType", "body"]
        },
        output: {
          type: "object",
          properties: {
            type: { enum: ["json"] },
            example: { type: "object" },
            schema: { type: "object" }
          },
          required: ["type"]
        }
      },
      required: ["input"]
    }
  };
}

function mockPaymentMiddleware(
  services: AnyServiceDefinition[],
  config: PaymentConfig,
  env: NodeJS.ProcessEnv
): RequestHandler {
  const priceByRoute = new Map(
    services.map((service) => [
      `POST ${service.path}`,
      {
        serviceId: service.id,
        priceUsd: getServicePriceUsd(service, env)
      }
    ])
  );

  return (req, res, next) => {
    const route = priceByRoute.get(`${req.method.toUpperCase()} ${req.path}`);
    if (route) {
      res.locals.payment = {
        mode: config.mode,
        status: "not_charged",
        priceUsd: route.priceUsd,
        network: config.network,
        serviceId: route.serviceId
      };
    }
    next();
  };
}

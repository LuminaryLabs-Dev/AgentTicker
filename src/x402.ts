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
        mimeType: "application/json"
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

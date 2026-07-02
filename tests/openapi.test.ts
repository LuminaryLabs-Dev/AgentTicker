import { describe, expect, it } from "vitest";
import { createOpenApiDocument } from "../src/openapi.js";
import { services } from "../src/services/index.js";

describe("openapi discovery", () => {
  it("exposes all paid routes with payment metadata and 402 responses", () => {
    const doc = createOpenApiDocument({
      PUBLIC_BASE_URL: "http://127.0.0.1:4021",
      X402_PAYMENT_MODE: "mock",
      X402_DEFAULT_PRICE_USD: "0.05"
    });

    expect(doc.openapi).toBe("3.1.0");
    const paths = doc.paths as Record<string, any>;

    for (const service of services) {
      const operation = paths[service.path]?.post;
      expect(operation, service.id).toBeTruthy();
      expect(operation["x-payment-info"], service.id).toBeTruthy();
      expect(operation.responses["402"], service.id).toBeTruthy();
      expect(operation.requestBody.content["application/json"].schema, service.id).toBeTruthy();
    }
  });
});

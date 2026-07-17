import { describe, expect, it } from "vitest";
import { services } from "../src/services/index.js";

describe("service contracts", () => {
  it("registers the five launch services", () => {
    expect(services.map((service) => service.id)).toEqual([
      "source-packet",
      "research-directive",
      "repo-audit",
      "domain-extract",
      "review-image-batch",
      "agent-ticker"
    ]);
  });

  it("validates sample inputs and builds useful packets", async () => {
    for (const service of services) {
      const parsed = service.inputSchema.safeParse(service.sampleInput);
      expect(parsed.success, service.id).toBe(true);

      if (!parsed.success) {
        continue;
      }

      const built = await service.build({
        input: parsed.data,
        runId: `${service.id}-test`,
        createdAt: "2026-07-02T00:00:00.000Z",
        runtime: {
          env: {
            X402_PAYMENT_MODE: "mock",
            AGENT_TICKER_PROVIDER_MODE: "fixture"
          },
          fetch: globalThis.fetch,
          now: () => new Date("2026-07-02T00:00:00.000Z")
        }
      });

      if (service.responseMode !== "direct") {
        expect(built.markdown?.length, service.id).toBeGreaterThan(30);
        expect(built.nextActions?.length, service.id).toBeGreaterThan(0);
      }
      expect(built.result, service.id).toBeTruthy();
    }
  });
});

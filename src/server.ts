import express, { type ErrorRequestHandler, type RequestHandler } from "express";
import { fileURLToPath } from "node:url";
import { createCatalog, getPaymentConfig } from "./catalog.js";
import { createOpenApiDocument } from "./openapi.js";
import { services } from "./services/index.js";
import { persistPacket } from "./storage.js";
import type { AnyServiceDefinition, PaymentConfig, ServicePacket } from "./types.js";
import { createRunId, hashInput } from "./utils.js";
import { createPaymentMiddleware, createPaymentSummary } from "./x402.js";

export async function createApp(env: NodeJS.ProcessEnv = process.env) {
  const app = express();
  const paymentConfig = getPaymentConfig(env);

  app.disable("x-powered-by");
  app.use(express.json({ limit: "256kb" }));

  app.get("/", landingPageHandler(paymentConfig, env));
  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      serviceCount: services.length,
      paymentMode: paymentConfig.mode
    });
  });
  app.get("/catalog", (_req, res) => {
    res.json({
      paymentMode: paymentConfig.mode,
      services: createCatalog(env)
    });
  });
  app.get("/openapi.json", (_req, res) => {
    res.json(createOpenApiDocument(env));
  });
  app.get("/favicon.svg", (_req, res) => {
    res.type("image/svg+xml").send(faviconSvg);
  });
  app.get("/favicon.ico", (_req, res) => {
    res.type("image/svg+xml").send(faviconSvg);
  });

  app.use(createPaymentMiddleware(services, paymentConfig, env));

  for (const service of services) {
    app.post(service.path, serviceHandler(service, paymentConfig, env));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

function landingPageHandler(
  paymentConfig: PaymentConfig,
  env: NodeJS.ProcessEnv
): RequestHandler {
  return (_req, res) => {
    const catalog = createCatalog(env);
    const cards = catalog
      .map(
        (item) => `
          <article class="card">
            <p class="eyebrow">${item.sourceProduct}</p>
            <h2>${escapeHtml(item.title)}</h2>
            <p>${escapeHtml(item.summary)}</p>
            <code>POST ${item.path}</code>
            <strong>$${item.priceUsd}</strong>
          </article>`
      )
      .join("");

    res.type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <title>x402Scan Services</title>
  <style>
    :root {
      --ink: #17211f;
      --paper: #f7f1e3;
      --line: #243b34;
      --accent: #df6b2f;
      --soft: #e7d7b8;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: var(--ink);
      background:
        radial-gradient(circle at 20% 20%, #ffd98a 0, transparent 30%),
        linear-gradient(135deg, #f9f0d1 0%, #d9ece3 55%, #a9c6b4 100%);
      font-family: "Avenir Next", "Trebuchet MS", sans-serif;
      min-height: 100vh;
    }
    main { width: min(1120px, calc(100% - 32px)); margin: 0 auto; padding: 56px 0; }
    .hero {
      border: 3px solid var(--line);
      border-radius: 28px;
      background: rgba(247, 241, 227, 0.84);
      box-shadow: 12px 12px 0 var(--line);
      padding: clamp(28px, 6vw, 72px);
    }
    .eyebrow { letter-spacing: .14em; text-transform: uppercase; font-size: 12px; font-weight: 800; }
    h1 { font-size: clamp(42px, 8vw, 88px); line-height: .9; margin: 10px 0 16px; max-width: 820px; }
    .lead { font-size: clamp(18px, 2.4vw, 26px); max-width: 760px; }
    .controls { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
    a.button {
      border: 2px solid var(--line);
      border-radius: 999px;
      color: var(--ink);
      background: var(--accent);
      text-decoration: none;
      padding: 12px 18px;
      font-weight: 800;
    }
    a.button.secondary { background: var(--soft); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; margin-top: 32px; }
    .card { border: 2px solid var(--line); border-radius: 20px; background: rgba(255,255,255,.54); padding: 18px; }
    .card h2 { margin: 4px 0 8px; font-size: 22px; }
    .card code { display: block; overflow-wrap: anywhere; margin: 12px 0; }
    .card strong { color: #93400f; }
  </style>
</head>
<body>
  <main>
    <section class="hero">
      <p class="eyebrow">Luminary Labs private x402 bundle</p>
      <h1>Five paid agent services, ready for x402scan.</h1>
      <p class="lead">Run in mock mode now. Switch to x402 testnet or mainnet only after wallet, facilitator, deployment, and registration are approved.</p>
      <div class="controls" aria-label="Hero controls">
        <a class="button" href="/catalog">View Catalog</a>
        <a class="button secondary" href="/openapi.json">OpenAPI JSON</a>
        <a class="button secondary" href="/health">Health</a>
      </div>
      <div class="grid">${cards}</div>
      <p class="eyebrow">Payment mode: ${paymentConfig.mode}</p>
    </section>
  </main>
</body>
</html>`);
  };
}

function serviceHandler(
  service: AnyServiceDefinition,
  paymentConfig: PaymentConfig,
  env: NodeJS.ProcessEnv
): RequestHandler {
  return async (req, res, next) => {
    try {
      const parsed = service.inputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "invalid_request",
          service: service.id,
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message
          }))
        });
        return;
      }

      const createdAt = new Date().toISOString();
      const runId = createRunId(service.id, new Date(createdAt));
      const built = await service.build({
        input: parsed.data,
        runId,
        createdAt
      });

      const packet: ServicePacket<unknown> = {
        service: service.id,
        runId,
        createdAt,
        result: built.result,
        markdown: built.markdown,
        nextActions: built.nextActions,
        proof: {
          sourceProduct: service.sourceProduct,
          sourceRepo: service.sourceRepo,
          distilledFrom: "small deterministic service contract",
          inputHash: hashInput(parsed.data),
          artifactPath: "",
          version: "0.1.0"
        },
        payment: createPaymentSummary(service, paymentConfig, env)
      };

      const artifactPath = await persistPacket(service.id, packet);
      packet.proof.artifactPath = artifactPath;
      await persistPacket(service.id, packet);

      res.json(packet);
    } catch (error) {
      next(error);
    }
  };
}

const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: "not_found",
    path: req.path
  });
};

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  res.status(500).json({
    error: "internal_error",
    message: error instanceof Error ? error.message : "Unexpected error"
  });
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#f7f1e3"/>
  <path d="M12 36c10-22 30-22 40 0" fill="none" stroke="#243b34" stroke-width="5" stroke-linecap="round"/>
  <circle cx="32" cy="34" r="10" fill="#df6b2f" stroke="#243b34" stroke-width="4"/>
  <path d="M20 48h24" stroke="#243b34" stroke-width="5" stroke-linecap="round"/>
</svg>`;

async function main() {
  const app = await createApp();
  const port = Number(process.env.PORT ?? "4021");
  app.listen(port, () => {
    console.log(`x402Scan Services listening on http://127.0.0.1:${port}`);
  });
}

const entryPath = process.argv[1] ? fileURLToPath(import.meta.url) === process.argv[1] : false;
if (entryPath) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

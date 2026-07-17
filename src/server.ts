import express, { type ErrorRequestHandler, type RequestHandler } from "express";
import { fileURLToPath } from "node:url";
import { getAgentTickerEngine } from "./agentTicker.js";
import { createCatalog, getPaymentConfig } from "./catalog.js";
import { createOpenApiDocument } from "./openapi.js";
import { services } from "./services/index.js";
import { packetArtifactPath, persistPacket } from "./storage.js";
import {
  ServiceHttpError,
  type AnyServiceDefinition,
  type PaymentConfig,
  type ServicePacket,
  type ServiceRuntime
} from "./types.js";
import { createRunId, hashInput } from "./utils.js";
import { createPaymentMiddleware, createPaymentSummary } from "./x402.js";

export interface AppOverrides {
  fetch?: typeof globalThis.fetch;
  now?: () => Date;
}

export async function createApp(
  env: NodeJS.ProcessEnv = process.env,
  overrides: AppOverrides = {}
) {
  const app = express();
  const paymentConfig = getPaymentConfig(env);
  const runtime: ServiceRuntime = {
    env,
    fetch: overrides.fetch ?? globalThis.fetch,
    now: overrides.now ?? (() => new Date())
  };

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
  app.get("/health/agent-ticker", (_req, res) => {
    const health = getAgentTickerEngine(runtime).health();
    res.status(health.ok ? 200 : 503).json(health);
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
    app.post(service.path, serviceHandler(service, paymentConfig, env, runtime));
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
    const publicBaseUrl = env.PUBLIC_BASE_URL ?? "http://127.0.0.1:4021";
    const paymentStatus =
      paymentConfig.mode === "mock"
        ? "Mock mode: free local calls"
        : paymentConfig.payTo
          ? `${paymentConfig.mode}: 402 payment gate active`
          : `${paymentConfig.mode}: missing X402_PAY_TO_EVM`;
    const firstService = catalog[0];
    const sampleCurl = firstService
      ? `curl -i -X POST ${publicBaseUrl}${firstService.path} \\
  -H "content-type: application/json" \\
  -d '${JSON.stringify(firstService.inputExample)}'`
      : "";
    const cards = catalog
      .map(
        (item) => `
          <article class="service-card">
            <div>
              <p class="eyebrow">${escapeHtml(item.sourceProduct)}</p>
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.summary)}</p>
            </div>
            <div class="route-row">
              <code>POST ${escapeHtml(item.path)}</code>
              <strong>$${escapeHtml(item.priceUsd)}</strong>
            </div>
            <details>
              <summary>Sample payload</summary>
              <pre><code>${escapeHtml(JSON.stringify(item.inputExample, null, 2))}</code></pre>
            </details>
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
      --ink: #16231f;
      --paper: #f8efd8;
      --line: #213a32;
      --accent: #e86f2f;
      --accent-2: #2f8f83;
      --soft: #ecd9b6;
      --mint: #d7eee3;
      --night: #172822;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      color: var(--ink);
      background:
        radial-gradient(circle at 16% 12%, #ffd077 0, transparent 28%),
        radial-gradient(circle at 88% 4%, #89d6c2 0, transparent 24%),
        linear-gradient(135deg, #fbf0cf 0%, #dbece4 55%, #9ebfae 100%);
      font-family: "Avenir Next", "Trebuchet MS", sans-serif;
      min-height: 100vh;
    }
    main { width: min(1180px, calc(100% - 32px)); margin: 0 auto; padding: 32px 0 72px; }
    .topbar { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 18px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 900; letter-spacing: -.02em; }
    .brand-mark { width: 34px; height: 34px; border: 2px solid var(--line); border-radius: 10px; background: var(--accent); box-shadow: 4px 4px 0 var(--line); }
    .pill { border: 2px solid var(--line); border-radius: 999px; padding: 8px 12px; background: rgba(248,239,216,.72); font-size: 13px; font-weight: 800; }
    .hero {
      border: 3px solid var(--line);
      border-radius: 32px;
      background: rgba(247, 241, 227, 0.84);
      box-shadow: 14px 14px 0 var(--line);
      padding: clamp(26px, 6vw, 68px);
      position: relative;
      overflow: hidden;
    }
    .hero:after {
      content: "";
      position: absolute;
      right: -90px;
      top: -110px;
      width: 300px;
      height: 300px;
      border: 3px solid var(--line);
      border-radius: 50%;
      background: rgba(232,111,47,.2);
    }
    .hero-grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(280px, .65fr); gap: 36px; align-items: end; position: relative; z-index: 1; }
    .eyebrow { letter-spacing: .14em; text-transform: uppercase; font-size: 12px; font-weight: 900; margin: 0 0 10px; }
    h1 { font-size: clamp(46px, 8vw, 92px); line-height: .88; margin: 10px 0 18px; max-width: 830px; letter-spacing: -.06em; }
    h2 { font-size: clamp(28px, 4vw, 48px); margin: 0 0 14px; letter-spacing: -.04em; }
    h3 { margin: 4px 0 8px; font-size: 23px; letter-spacing: -.03em; }
    .lead { font-size: clamp(18px, 2.2vw, 25px); max-width: 760px; line-height: 1.3; }
    .controls { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
    a.button, button.copy {
      border: 2px solid var(--line);
      border-radius: 999px;
      color: var(--ink);
      background: var(--accent);
      text-decoration: none;
      padding: 12px 18px;
      font-weight: 900;
      cursor: pointer;
      box-shadow: 3px 3px 0 var(--line);
    }
    a.button.secondary, button.copy { background: var(--soft); }
    .status-panel {
      border: 2px solid var(--line);
      border-radius: 24px;
      background: var(--night);
      color: var(--paper);
      padding: 20px;
      box-shadow: 8px 8px 0 rgba(33,58,50,.34);
    }
    .status-panel dl { display: grid; gap: 12px; margin: 0; }
    .status-panel div { display: grid; gap: 4px; }
    .status-panel dt { color: #a6d9c8; font-size: 12px; text-transform: uppercase; letter-spacing: .1em; font-weight: 900; }
    .status-panel dd { margin: 0; overflow-wrap: anywhere; font-weight: 800; }
    .section { margin-top: 32px; border: 3px solid var(--line); border-radius: 28px; background: rgba(255,255,255,.52); padding: clamp(20px, 4vw, 34px); }
    .split { display: grid; grid-template-columns: minmax(0, .9fr) minmax(280px, 1.1fr); gap: 22px; align-items: start; }
    .checklist { display: grid; gap: 12px; padding: 0; margin: 18px 0 0; list-style: none; }
    .checklist li { border: 2px solid var(--line); border-radius: 18px; background: var(--mint); padding: 14px 16px; font-weight: 800; }
    .terminal {
      border: 2px solid var(--line);
      border-radius: 20px;
      background: #0f1a16;
      color: #d9f7e8;
      padding: 18px;
      overflow: auto;
      box-shadow: 6px 6px 0 var(--line);
    }
    pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    code { font-family: "SFMono-Regular", "Menlo", monospace; font-size: 13px; }
    .service-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 16px; margin-top: 22px; }
    .service-card {
      border: 2px solid var(--line);
      border-radius: 22px;
      background: rgba(255,255,255,.66);
      padding: 18px;
      min-height: 230px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 14px;
    }
    .service-card p { line-height: 1.42; }
    .route-row { display: flex; justify-content: space-between; gap: 10px; align-items: center; border-top: 2px solid var(--line); padding-top: 12px; }
    .route-row code { overflow-wrap: anywhere; }
    .route-row strong { color: #93400f; white-space: nowrap; }
    details { border: 1px solid rgba(33,58,50,.3); border-radius: 14px; padding: 10px; background: rgba(248,239,216,.55); }
    summary { cursor: pointer; font-weight: 900; }
    details pre { margin-top: 10px; font-size: 12px; }
    .flow { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 18px; }
    .flow div { border: 2px solid var(--line); border-radius: 18px; background: var(--paper); padding: 14px; font-weight: 800; }
    .muted { color: #4f625a; }
    @media (max-width: 820px) {
      .hero-grid, .split, .flow { grid-template-columns: 1fr; }
      h1 { font-size: clamp(42px, 14vw, 72px); }
      .topbar { align-items: flex-start; flex-direction: column; }
    }
  </style>
</head>
<body>
  <main>
    <div class="topbar">
      <div class="brand"><span class="brand-mark"></span> x402Scan Services</div>
      <div class="pill">${escapeHtml(paymentStatus)}</div>
    </div>
    <section class="hero">
      <div class="hero-grid">
        <div>
          <p class="eyebrow">Luminary Labs private x402 bundle</p>
          <h1>Paid API packets for agent work.</h1>
          <p class="lead">Six paid endpoints for sourcing, research planning, repo audits, domain extraction, image-batch review, and live batch crypto prices. Built for x402scan discovery and agent pay-per-call use.</p>
          <div class="controls" aria-label="Hero controls">
            <a class="button" href="/catalog">View Catalog</a>
            <a class="button secondary" href="/openapi.json">OpenAPI JSON</a>
            <a class="button secondary" href="#services">Service Menu</a>
          </div>
        </div>
        <aside class="status-panel" aria-label="Deployment status">
          <dl>
            <div><dt>Base URL</dt><dd>${escapeHtml(publicBaseUrl)}</dd></div>
            <div><dt>Payment Mode</dt><dd>${escapeHtml(paymentConfig.mode)}</dd></div>
            <div><dt>Network</dt><dd>${escapeHtml(paymentConfig.network)}</dd></div>
            <div><dt>Receive Wallet</dt><dd>${paymentConfig.payTo ? escapeHtml(paymentConfig.payTo) : "Set X402_PAY_TO_EVM"}</dd></div>
          </dl>
        </aside>
      </div>
    </section>

    <section class="section split" aria-label="Launch checklist">
      <div>
        <p class="eyebrow">Render launch checklist</p>
        <h2>Set it once, then test the 402 gate.</h2>
        <p class="muted">This page is also the operator surface. If the public URL, wallet, or network is wrong, fix Render env vars and redeploy.</p>
        <ul class="checklist">
          <li>Runtime: Node</li>
          <li>Build command: <code>npm ci && npm run build</code></li>
          <li>Start command: <code>npm start</code></li>
          <li>Testnet network: <code>eip155:84532</code></li>
          <li>Public wallet only: <code>X402_PAY_TO_EVM=0x...</code></li>
        </ul>
      </div>
      <div class="terminal">
        <pre><code>${escapeHtml(sampleCurl)}</code></pre>
      </div>
    </section>

    <section class="section" aria-label="x402 request flow">
      <p class="eyebrow">How the paid call works</p>
      <h2>Agent asks, server prices, wallet pays, packet returns.</h2>
      <div class="flow">
        <div>1. Agent discovers <code>/openapi.json</code>.</div>
        <div>2. Agent calls a paid endpoint.</div>
        <div>3. Server returns <code>402 Payment Required</code>.</div>
        <div>4. Paid retry returns the service JSON response.</div>
      </div>
    </section>

    <section class="section" id="services" aria-label="Service catalog">
      <p class="eyebrow">${catalog.length} launch endpoints</p>
      <h2>Small paid tools, each useful in one request.</h2>
      <div class="service-grid">${cards}</div>
    </section>
  </main>
</body>
</html>`);
  };
}

function serviceHandler(
  service: AnyServiceDefinition,
  paymentConfig: PaymentConfig,
  env: NodeJS.ProcessEnv,
  runtime: ServiceRuntime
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

      const now = runtime.now();
      const createdAt = now.toISOString();
      const runId = createRunId(service.id, now);
      const built = await service.build({
        input: parsed.data,
        runId,
        createdAt,
        runtime
      });

      if (service.responseMode === "direct") {
        res.json(built.result);
        return;
      }

      const packet: ServicePacket<unknown> = {
        service: service.id,
        runId,
        createdAt,
        result: built.result,
        markdown: built.markdown ?? "",
        nextActions: built.nextActions ?? [],
        proof: {
          sourceProduct: service.sourceProduct,
          sourceRepo: service.sourceRepo,
          distilledFrom: "small deterministic service contract",
          inputHash: hashInput(parsed.data),
          artifactPath: packetArtifactPath(service.id, runId),
          version: "0.1.0"
        },
        payment: createPaymentSummary(service, paymentConfig, env)
      };

      if (service.persistResult !== false) {
        await persistPacket(service.id, packet);
      }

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
  if (error instanceof ServiceHttpError) {
    res.status(error.status).json({
      error: error.code,
      message: error.message,
      details: error.details
    });
    return;
  }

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

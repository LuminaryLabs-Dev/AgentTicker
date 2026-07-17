import { ServiceHttpError, type ServiceRuntime } from "./types.js";

export const AGENT_TICKER_MAX_BATCH = 50;
export const AGENT_TICKER_DEFAULT_MAX_AGE_MS = 30_000;
export const AGENT_TICKER_MIN_MAX_AGE_MS = 5_000;
export const AGENT_TICKER_MAX_MAX_AGE_MS = 120_000;
export const AGENT_TICKER_MIN_RESOLVED_RATIO = 0.9;
export const AGENT_TICKER_MAX_DISPERSION_BPS = 100;

interface SymbolDefinition {
  id: string;
  name: string;
}

export const AGENT_TICKER_SYMBOLS: Record<string, SymbolDefinition> = {
  BTC: { id: "bitcoin", name: "Bitcoin" },
  ETH: { id: "ethereum", name: "Ethereum" },
  USDT: { id: "tether", name: "Tether" },
  XRP: { id: "ripple", name: "XRP" },
  BNB: { id: "binancecoin", name: "BNB" },
  SOL: { id: "solana", name: "Solana" },
  USDC: { id: "usd-coin", name: "USDC" },
  DOGE: { id: "dogecoin", name: "Dogecoin" },
  ADA: { id: "cardano", name: "Cardano" },
  TRX: { id: "tron", name: "TRON" },
  HYPE: { id: "hyperliquid", name: "Hyperliquid" },
  LINK: { id: "chainlink", name: "Chainlink" },
  XLM: { id: "stellar", name: "Stellar" },
  BCH: { id: "bitcoin-cash", name: "Bitcoin Cash" },
  SUI: { id: "sui", name: "Sui" },
  AVAX: { id: "avalanche-2", name: "Avalanche" },
  LTC: { id: "litecoin", name: "Litecoin" },
  SHIB: { id: "shiba-inu", name: "Shiba Inu" },
  TON: { id: "the-open-network", name: "Toncoin" },
  DOT: { id: "polkadot", name: "Polkadot" },
  DAI: { id: "dai", name: "Dai" },
  UNI: { id: "uniswap", name: "Uniswap" },
  AAVE: { id: "aave", name: "Aave" },
  NEAR: { id: "near", name: "NEAR Protocol" },
  APT: { id: "aptos", name: "Aptos" },
  ICP: { id: "internet-computer", name: "Internet Computer" },
  ETC: { id: "ethereum-classic", name: "Ethereum Classic" },
  POL: { id: "matic-network", name: "POL" },
  ARB: { id: "arbitrum", name: "Arbitrum" },
  OP: { id: "optimism", name: "Optimism" },
  FIL: { id: "filecoin", name: "Filecoin" },
  ATOM: { id: "cosmos", name: "Cosmos Hub" },
  INJ: { id: "injective-protocol", name: "Injective" },
  SEI: { id: "sei-network", name: "Sei" },
  ALGO: { id: "algorand", name: "Algorand" },
  VET: { id: "vechain", name: "VeChain" },
  KAS: { id: "kaspa", name: "Kaspa" },
  RENDER: { id: "render-token", name: "Render" },
  TAO: { id: "bittensor", name: "Bittensor" },
  PEPE: { id: "pepe", name: "Pepe" },
  BONK: { id: "bonk", name: "Bonk" },
  WIF: { id: "dogwifcoin", name: "dogwifhat" },
  FET: { id: "artificial-superintelligence-alliance", name: "Artificial Superintelligence Alliance" },
  JUP: { id: "jupiter-exchange-solana", name: "Jupiter" },
  ENA: { id: "ethena", name: "Ethena" },
  ONDO: { id: "ondo-finance", name: "Ondo" },
  MKR: { id: "maker", name: "Maker" },
  GRT: { id: "the-graph", name: "The Graph" },
  RUNE: { id: "thorchain", name: "THORChain" },
  LDO: { id: "lido-dao", name: "Lido DAO" }
};

export type AssetReference =
  | {
      kind: "symbol";
      ref: string;
      canonical: string;
      symbol: string;
      name: string;
      coinGeckoId: string;
    }
  | {
      kind: "contract";
      ref: string;
      canonical: string;
      chain: "base" | "solana";
      address: string;
    };

export interface ProviderQuote {
  provider: "coingecko" | "pyth" | "dexscreener";
  priceUsd: number;
  observedAt: number;
  timestampBasis: "provider" | "received";
  change24hPct?: number;
  symbol?: string;
  name?: string;
  liquidityUsd?: number;
}

export interface AgentTickerRequest {
  assets: string[];
  maxAgeMs: number;
}

export interface AgentTickerOkItem {
  ref: string;
  status: "ok";
  asset: {
    symbol: string;
    name: string;
    chain?: "base" | "solana";
    address?: string;
  };
  priceUsd: string;
  change24hPct?: number;
  observedAt: string;
  ageMs: number;
  sources: string[];
  sourceCount: number;
  dispersionBps: number;
  confidence: "high" | "medium";
}

export interface AgentTickerUnresolvedItem {
  ref: string;
  status: "unresolved";
  code: "insufficient_sources" | "stale_sources" | "excessive_dispersion" | "provider_unavailable";
}

export type AgentTickerItem = AgentTickerOkItem | AgentTickerUnresolvedItem;

export interface AgentTickerResponse {
  service: "agent-ticker";
  requestId: string;
  quoteCurrency: "USD";
  asOf: string;
  requested: number;
  resolved: number;
  quality: {
    resolvedRatio: number;
    threshold: number;
    maxAgeMs: number;
  };
  items: AgentTickerItem[];
}

interface ProviderHealthState {
  configured: boolean;
  consecutiveFailures: number;
  circuitOpenUntil?: string;
  lastSuccessAt?: string;
  lastFailureAt?: string;
  lastLatencyMs?: number;
}

interface CacheEntry {
  expiresAt: number;
  quotes: ProviderQuote[];
}

const engines = new WeakMap<NodeJS.ProcessEnv, AgentTickerEngine>();

export function getAgentTickerEngine(runtime: ServiceRuntime): AgentTickerEngine {
  const existing = engines.get(runtime.env);
  if (existing) {
    return existing;
  }
  const engine = new AgentTickerEngine(runtime);
  engines.set(runtime.env, engine);
  return engine;
}

export function parseAssetReference(raw: string): AssetReference | undefined {
  const trimmed = raw.trim();
  const symbol = trimmed.toUpperCase();
  const definition = AGENT_TICKER_SYMBOLS[symbol];
  if (/^[A-Za-z0-9]{2,12}$/.test(trimmed) && definition) {
    return {
      kind: "symbol",
      ref: raw,
      canonical: `symbol:${symbol}`,
      symbol,
      name: definition.name,
      coinGeckoId: definition.id
    };
  }

  const baseMatch = /^base:(0x[a-fA-F0-9]{40})$/.exec(trimmed);
  if (baseMatch) {
    const address = baseMatch[1].toLowerCase();
    return { kind: "contract", ref: raw, canonical: `base:${address}`, chain: "base", address };
  }

  const solanaMatch = /^solana:([1-9A-HJ-NP-Za-km-z]{32,44})$/.exec(trimmed);
  if (solanaMatch) {
    const address = solanaMatch[1];
    return { kind: "contract", ref: raw, canonical: `solana:${address}`, chain: "solana", address };
  }

  return undefined;
}

export function isSupportedAssetReference(value: string): boolean {
  return parseAssetReference(value) !== undefined;
}

export function formatPrice(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Price must be a positive finite number.");
  }
  const digits = value >= 1 ? 8 : 18;
  return value.toFixed(digits).replace(/0+$/, "").replace(/\.$/, "");
}

export function buildConsensus(
  asset: AssetReference,
  quotes: ProviderQuote[],
  nowMs: number,
  maxAgeMs: number
): AgentTickerItem {
  const positive = quotes.filter((quote) => Number.isFinite(quote.priceUsd) && quote.priceUsd > 0);
  const fresh = positive.filter((quote) => nowMs - quote.observedAt <= maxAgeMs);
  if (positive.length > 0 && fresh.length < 2) {
    return { ref: asset.ref, status: "unresolved", code: "stale_sources" };
  }
  if (fresh.length < 2) {
    return {
      ref: asset.ref,
      status: "unresolved",
      code: quotes.length === 0 ? "provider_unavailable" : "insufficient_sources"
    };
  }

  const ordered = [...fresh].sort((left, right) => left.priceUsd - right.priceUsd);
  const middle = Math.floor(ordered.length / 2);
  const median =
    ordered.length % 2 === 0
      ? (ordered[middle - 1].priceUsd + ordered[middle].priceUsd) / 2
      : ordered[middle].priceUsd;
  const dispersionBps = ((ordered.at(-1)!.priceUsd - ordered[0].priceUsd) / median) * 10_000;
  if (dispersionBps > AGENT_TICKER_MAX_DISPERSION_BPS) {
    return { ref: asset.ref, status: "unresolved", code: "excessive_dispersion" };
  }

  const oldestObservedAt = Math.min(...fresh.map((quote) => quote.observedAt));
  const coinGeckoChange = fresh.find((quote) => quote.provider === "coingecko")?.change24hPct;
  const dexChange = [...fresh]
    .filter((quote) => quote.provider === "dexscreener" && quote.change24hPct !== undefined)
    .sort((left, right) => (right.liquidityUsd ?? 0) - (left.liquidityUsd ?? 0))[0]?.change24hPct;
  const identityQuote = fresh.find((quote) => quote.symbol || quote.name);
  const symbol = asset.kind === "symbol" ? asset.symbol : identityQuote?.symbol ?? "UNKNOWN";
  const name = asset.kind === "symbol" ? asset.name : identityQuote?.name ?? symbol;
  const dispersionRounded = Number(dispersionBps.toFixed(2));

  return {
    ref: asset.ref,
    status: "ok",
    asset: {
      symbol,
      name,
      ...(asset.kind === "contract" ? { chain: asset.chain, address: asset.address } : {})
    },
    priceUsd: formatPrice(median),
    ...(coinGeckoChange ?? dexChange) !== undefined
      ? { change24hPct: Number((coinGeckoChange ?? dexChange)!.toFixed(6)) }
      : {},
    observedAt: new Date(oldestObservedAt).toISOString(),
    ageMs: Math.max(0, nowMs - oldestObservedAt),
    sources: fresh.map((quote) => quote.provider).sort(),
    sourceCount: fresh.length,
    dispersionBps: dispersionRounded,
    confidence: fresh.length >= 3 && dispersionBps <= 25 ? "high" : "medium"
  };
}

export class AgentTickerEngine {
  private readonly cache = new Map<string, CacheEntry>();
  private cacheHits = 0;
  private cacheMisses = 0;
  private readonly providerHealth: Record<ProviderQuote["provider"], ProviderHealthState>;
  private pythFeedMap?: Map<string, string>;

  constructor(private readonly runtime: ServiceRuntime) {
    const fixture = runtime.env.AGENT_TICKER_PROVIDER_MODE === "fixture";
    this.providerHealth = {
      coingecko: { configured: fixture || Boolean(runtime.env.COINGECKO_API_KEY), consecutiveFailures: 0 },
      pyth: { configured: fixture || Boolean(runtime.env.PYTH_API_KEY), consecutiveFailures: 0 },
      dexscreener: { configured: true, consecutiveFailures: 0 }
    };
  }

  async getPrices(input: AgentTickerRequest, requestId: string, asOf: string): Promise<AgentTickerResponse> {
    const assets = input.assets.map((asset) => parseAssetReference(asset)!);
    const nowMs = this.runtime.now().getTime();
    const quotes = await this.loadQuotes(assets, nowMs);
    const items = assets.map((asset) =>
      buildConsensus(asset, quotes.get(asset.canonical) ?? [], nowMs, input.maxAgeMs)
    );
    const resolved = items.filter((item) => item.status === "ok").length;
    const resolvedRatio = Number((resolved / items.length).toFixed(4));
    const response: AgentTickerResponse = {
      service: "agent-ticker",
      requestId,
      quoteCurrency: "USD",
      asOf,
      requested: items.length,
      resolved,
      quality: {
        resolvedRatio,
        threshold: AGENT_TICKER_MIN_RESOLVED_RATIO,
        maxAgeMs: input.maxAgeMs
      },
      items
    };

    if (resolvedRatio < AGENT_TICKER_MIN_RESOLVED_RATIO) {
      throw new ServiceHttpError(
        503,
        "quality_threshold_not_met",
        "AgentTicker could not resolve enough fresh, consistent prices.",
        response
      );
    }

    return response;
  }

  health(): Record<string, unknown> {
    const requests = this.cacheHits + this.cacheMisses;
    return {
      ok: Object.values(this.providerHealth).filter((provider) => provider.configured).length >= 2,
      mode: this.runtime.env.AGENT_TICKER_PROVIDER_MODE ?? "live",
      providers: this.providerHealth,
      cache: {
        entries: this.cache.size,
        hits: this.cacheHits,
        misses: this.cacheMisses,
        hitRatio: requests === 0 ? 0 : Number((this.cacheHits / requests).toFixed(4))
      }
    };
  }

  private async loadQuotes(assets: AssetReference[], nowMs: number): Promise<Map<string, ProviderQuote[]>> {
    const output = new Map<string, ProviderQuote[]>();
    const missing: AssetReference[] = [];
    for (const asset of assets) {
      const cached = this.cache.get(asset.canonical);
      if (cached && cached.expiresAt > nowMs) {
        this.cacheHits += 1;
        output.set(asset.canonical, cached.quotes);
      } else {
        this.cacheMisses += 1;
        missing.push(asset);
      }
    }

    if (missing.length === 0) {
      return output;
    }

    const fetched =
      this.runtime.env.AGENT_TICKER_PROVIDER_MODE === "fixture"
        ? this.fixtureQuotes(missing, nowMs)
        : await this.liveQuotes(missing, nowMs);

    for (const asset of missing) {
      const assetQuotes = fetched.get(asset.canonical) ?? [];
      output.set(asset.canonical, assetQuotes);
      this.cache.set(asset.canonical, {
        expiresAt: nowMs + 5_000,
        quotes: assetQuotes
      });
    }
    while (this.cache.size > 5_000) {
      const oldestKey = this.cache.keys().next().value as string | undefined;
      if (!oldestKey) break;
      this.cache.delete(oldestKey);
    }
    return output;
  }

  private fixtureQuotes(assets: AssetReference[], nowMs: number): Map<string, ProviderQuote[]> {
    const poor = this.runtime.env.AGENT_TICKER_FIXTURE_QUALITY === "poor";
    return new Map(
      assets.map((asset, index) => {
        const base = asset.kind === "symbol" ? fixturePrice(asset.symbol) : 10 + index;
        const identity =
          asset.kind === "symbol"
            ? { symbol: asset.symbol, name: asset.name }
            : { symbol: `TKN${index + 1}`, name: `Fixture Token ${index + 1}` };
        const quotes: ProviderQuote[] = [
          {
            provider: "coingecko",
            priceUsd: base,
            observedAt: nowMs - 1_000,
            timestampBasis: "provider",
            change24hPct: 1.25,
            ...identity
          }
        ];
        if (!poor) {
          quotes.push(
            {
              provider: "pyth",
              priceUsd: base * 1.0005,
              observedAt: nowMs - 500,
              timestampBasis: "provider",
              ...identity
            },
            {
              provider: "dexscreener",
              priceUsd: base * 0.9997,
              observedAt: nowMs,
              timestampBasis: "received",
              change24hPct: 1.2,
              liquidityUsd: 1_000_000,
              ...identity
            }
          );
        }
        return [asset.canonical, quotes];
      })
    );
  }

  private async liveQuotes(assets: AssetReference[], nowMs: number): Promise<Map<string, ProviderQuote[]>> {
    const collected = new Map<string, ProviderQuote[]>();
    const append = (quotes: Map<string, ProviderQuote[]>) => {
      for (const [key, values] of quotes) {
        collected.set(key, [...(collected.get(key) ?? []), ...values]);
      }
    };
    const results = await Promise.allSettled([
      this.runProvider("coingecko", () => this.fetchCoinGecko(assets, nowMs)),
      this.runProvider("pyth", () => this.fetchPyth(assets, nowMs)),
      this.runProvider("dexscreener", () => this.fetchDexScreener(assets, nowMs))
    ]);
    for (const result of results) {
      if (result.status === "fulfilled") append(result.value);
    }
    return collected;
  }

  private async runProvider(
    provider: ProviderQuote["provider"],
    operation: () => Promise<Map<string, ProviderQuote[]>>
  ): Promise<Map<string, ProviderQuote[]>> {
    const health = this.providerHealth[provider];
    const nowMs = this.runtime.now().getTime();
    const openUntil = health.circuitOpenUntil ? Date.parse(health.circuitOpenUntil) : 0;
    if (!health.configured || openUntil > nowMs) {
      return new Map();
    }
    const started = Date.now();
    try {
      const result = await operation();
      health.consecutiveFailures = 0;
      health.circuitOpenUntil = undefined;
      health.lastSuccessAt = this.runtime.now().toISOString();
      health.lastLatencyMs = Date.now() - started;
      return result;
    } catch {
      health.consecutiveFailures += 1;
      health.lastFailureAt = this.runtime.now().toISOString();
      health.lastLatencyMs = Date.now() - started;
      if (health.consecutiveFailures >= 5) {
        health.circuitOpenUntil = new Date(nowMs + 30_000).toISOString();
      }
      return new Map();
    }
  }

  private async fetchCoinGecko(
    assets: AssetReference[],
    nowMs: number
  ): Promise<Map<string, ProviderQuote[]>> {
    const key = this.runtime.env.COINGECKO_API_KEY;
    if (!key) throw new Error("COINGECKO_API_KEY is not configured.");
    const tier = this.runtime.env.COINGECKO_API_TIER === "pro" ? "pro" : "demo";
    const baseUrl =
      this.runtime.env.COINGECKO_API_BASE_URL ??
      (tier === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3");
    const headers = { [tier === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"]: key };
    const output = new Map<string, ProviderQuote[]>();
    const symbols = assets.filter((asset): asset is Extract<AssetReference, { kind: "symbol" }> => asset.kind === "symbol");
    if (symbols.length > 0) {
      const url = new URL(`${baseUrl}/simple/price`);
      url.searchParams.set("ids", symbols.map((asset) => asset.coinGeckoId).join(","));
      url.searchParams.set("vs_currencies", "usd");
      url.searchParams.set("include_24hr_change", "true");
      url.searchParams.set("include_last_updated_at", "true");
      url.searchParams.set("precision", "full");
      const data = await this.fetchJson(url, headers) as Record<string, Record<string, unknown>>;
      for (const asset of symbols) {
        const item = data[asset.coinGeckoId];
        const price = Number(item?.usd);
        if (!Number.isFinite(price) || price <= 0) continue;
        const timestamp = Number(item.last_updated_at) * 1_000;
        output.set(asset.canonical, [
          {
            provider: "coingecko",
            priceUsd: price,
            observedAt: Number.isFinite(timestamp) ? timestamp : nowMs,
            timestampBasis: Number.isFinite(timestamp) ? "provider" : "received",
            change24hPct: finiteNumber(item.usd_24h_change),
            symbol: asset.symbol,
            name: asset.name
          }
        ]);
      }
    }

    for (const chain of ["base", "solana"] as const) {
      const contracts = assets.filter(
        (asset): asset is Extract<AssetReference, { kind: "contract" }> =>
          asset.kind === "contract" && asset.chain === chain
      );
      for (const chunk of chunks(contracts, 100)) {
        if (chunk.length === 0) continue;
        const url = new URL(
          `${baseUrl}/onchain/simple/networks/${chain}/token_price/${chunk.map((asset) => asset.address).join(",")}`
        );
        url.searchParams.set("include_24hr_price_change", "true");
        const data = await this.fetchJson(url, headers) as {
          data?: { attributes?: Record<string, Record<string, string | number>> };
        };
        const attributes = data.data?.attributes ?? {};
        const prices = attributes.token_prices ?? {};
        const changes = attributes.h24_price_change_percentage ?? {};
        const timestamps = attributes.last_trade_timestamp ?? {};
        for (const asset of chunk) {
          const lookup = chain === "base" ? asset.address.toLowerCase() : asset.address;
          const price = Number(prices[lookup]);
          if (!Number.isFinite(price) || price <= 0) continue;
          const timestamp = Number(timestamps[lookup]) * 1_000;
          output.set(asset.canonical, [
            {
              provider: "coingecko",
              priceUsd: price,
              observedAt: Number.isFinite(timestamp) && timestamp > 0 ? timestamp : nowMs,
              timestampBasis: Number.isFinite(timestamp) && timestamp > 0 ? "provider" : "received",
              change24hPct: finiteNumber(changes[lookup])
            }
          ]);
        }
      }
    }
    return output;
  }

  private async fetchPyth(assets: AssetReference[], nowMs: number): Promise<Map<string, ProviderQuote[]>> {
    const key = this.runtime.env.PYTH_API_KEY;
    if (!key) throw new Error("PYTH_API_KEY is not configured.");
    const symbols = assets.filter((asset): asset is Extract<AssetReference, { kind: "symbol" }> => asset.kind === "symbol");
    if (symbols.length === 0) return new Map();
    const baseUrl = this.runtime.env.PYTH_API_BASE_URL ?? "https://pyth.dourolabs.app/hermes";
    const headers = { Authorization: `Bearer ${key}` };
    if (!this.pythFeedMap) {
      const feeds = await this.fetchJson(new URL(`${baseUrl}/v2/price_feeds?asset_type=crypto`), headers) as Array<{
        id?: string;
        attributes?: { base?: string; quote_currency?: string; symbol?: string };
      }>;
      this.pythFeedMap = new Map(
        feeds
          .filter(
            (feed) =>
              feed.id &&
              feed.attributes?.base &&
              feed.attributes.quote_currency === "USD" &&
              feed.attributes.symbol === `Crypto.${feed.attributes.base}/USD`
          )
          .map((feed) => [feed.attributes!.base!.toUpperCase(), feed.id!])
      );
    }
    const mapped = symbols
      .map((asset) => ({ asset, id: this.pythFeedMap!.get(asset.symbol) }))
      .filter((item): item is { asset: Extract<AssetReference, { kind: "symbol" }>; id: string } => Boolean(item.id));
    if (mapped.length === 0) return new Map();
    const url = new URL(`${baseUrl}/v2/updates/price/latest`);
    url.searchParams.set("parsed", "true");
    for (const item of mapped) url.searchParams.append("ids[]", item.id);
    const data = await this.fetchJson(url, headers) as {
      parsed?: Array<{ id?: string; price?: { price?: string; expo?: number; publish_time?: number } }>;
    };
    const parsedById = new Map((data.parsed ?? []).map((item) => [item.id, item]));
    const output = new Map<string, ProviderQuote[]>();
    for (const item of mapped) {
      const parsed = parsedById.get(item.id);
      const rawPrice = Number(parsed?.price?.price);
      const exponent = Number(parsed?.price?.expo);
      const price = rawPrice * 10 ** exponent;
      const timestamp = Number(parsed?.price?.publish_time) * 1_000;
      if (!Number.isFinite(price) || price <= 0) continue;
      output.set(item.asset.canonical, [
        {
          provider: "pyth",
          priceUsd: price,
          observedAt: Number.isFinite(timestamp) ? timestamp : nowMs,
          timestampBasis: Number.isFinite(timestamp) ? "provider" : "received",
          symbol: item.asset.symbol,
          name: item.asset.name
        }
      ]);
    }
    return output;
  }

  private async fetchDexScreener(
    assets: AssetReference[],
    nowMs: number
  ): Promise<Map<string, ProviderQuote[]>> {
    const baseUrl = this.runtime.env.DEXSCREENER_API_BASE_URL ?? "https://api.dexscreener.com";
    const output = new Map<string, ProviderQuote[]>();
    for (const chain of ["base", "solana"] as const) {
      const contracts = assets.filter(
        (asset): asset is Extract<AssetReference, { kind: "contract" }> =>
          asset.kind === "contract" && asset.chain === chain
      );
      for (const chunk of chunks(contracts, 30)) {
        if (chunk.length === 0) continue;
        const url = new URL(`${baseUrl}/tokens/v1/${chain}/${chunk.map((asset) => asset.address).join(",")}`);
        const pairs = await this.fetchJson(url, {}) as Array<{
          baseToken?: { address?: string; symbol?: string; name?: string };
          priceUsd?: string;
          priceChange?: { h24?: number };
          liquidity?: { usd?: number };
        }>;
        for (const asset of chunk) {
          const candidates = pairs
            .filter((pair) => sameAddress(chain, pair.baseToken?.address, asset.address))
            .filter((pair) => Number(pair.priceUsd) > 0 && Number(pair.liquidity?.usd) >= 10_000)
            .sort((left, right) => Number(right.liquidity?.usd) - Number(left.liquidity?.usd));
          const pair = candidates[0];
          if (!pair) continue;
          output.set(asset.canonical, [
            {
              provider: "dexscreener",
              priceUsd: Number(pair.priceUsd),
              observedAt: nowMs,
              timestampBasis: "received",
              change24hPct: finiteNumber(pair.priceChange?.h24),
              symbol: pair.baseToken?.symbol,
              name: pair.baseToken?.name,
              liquidityUsd: Number(pair.liquidity?.usd)
            }
          ]);
        }
      }
    }
    return output;
  }

  private async fetchJson(url: URL, headers: Record<string, string>): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2_000);
    try {
      const response = await this.runtime.fetch(url, {
        headers: { accept: "application/json", ...headers },
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`Provider request failed with ${response.status}.`);
      }
      return response.json();
    } finally {
      clearTimeout(timeout);
    }
  }
}

function fixturePrice(symbol: string): number {
  const fixed: Record<string, number> = { BTC: 64_000, ETH: 3_200, SOL: 150, USDC: 1, USDT: 1 };
  if (fixed[symbol]) return fixed[symbol];
  return 10 + [...symbol].reduce((total, character) => total + character.charCodeAt(0), 0);
}

function finiteNumber(value: unknown): number | undefined {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

function chunks<T>(values: T[], size: number): T[][] {
  const output: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    output.push(values.slice(index, index + size));
  }
  return output;
}

function sameAddress(chain: "base" | "solana", left: string | undefined, right: string): boolean {
  if (!left) return false;
  return chain === "base" ? left.toLowerCase() === right.toLowerCase() : left === right;
}

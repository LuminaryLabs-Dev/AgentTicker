import type { z } from "zod";

export type PaymentMode = "mock" | "testnet" | "mainnet";

export type JsonSchema = Record<string, unknown>;

export interface PaymentConfig {
  mode: PaymentMode;
  facilitatorUrl: string;
  network: string;
  payTo?: string;
  defaultPriceUsd: string;
}

export interface PaymentSummary {
  mode: PaymentMode;
  status: "not_charged" | "payment_required" | "paid";
  priceUsd: string;
  network: string;
}

export interface ServiceProof {
  sourceProduct: string;
  sourceRepo: string;
  distilledFrom: string;
  inputHash: string;
  artifactPath: string;
  version: string;
}

export interface ServicePacket<TResult> {
  service: string;
  runId: string;
  createdAt: string;
  result: TResult;
  markdown: string;
  nextActions: string[];
  proof: ServiceProof;
  payment: PaymentSummary;
}

export interface ServiceContext<TInput> {
  input: TInput;
  runId: string;
  createdAt: string;
  runtime: ServiceRuntime;
}

export interface ServiceRuntime {
  env: NodeJS.ProcessEnv;
  fetch: typeof globalThis.fetch;
  now: () => Date;
}

export interface ServiceBuildResult<TResult> {
  result: TResult;
  markdown?: string;
  nextActions?: string[];
}

export interface ServiceDefinition<TInput = any, TResult = any> {
  id: string;
  path: string;
  operationId: string;
  title: string;
  summary: string;
  description: string;
  sourceProduct: string;
  sourceRepo: string;
  priceEnvVar: string;
  defaultPriceUsd: string;
  inputSchema: z.ZodType<TInput, z.ZodTypeDef, any>;
  inputJsonSchema: JsonSchema;
  outputJsonSchema: JsonSchema;
  outputExample?: unknown;
  sampleInput: TInput;
  responseMode?: "packet" | "direct";
  persistResult?: boolean;
  build: (context: ServiceContext<TInput>) => Promise<ServiceBuildResult<TResult>>;
}

export type AnyServiceDefinition = ServiceDefinition<any, any>;

export interface PublicServiceCatalogItem {
  id: string;
  title: string;
  summary: string;
  description: string;
  sourceProduct: string;
  sourceRepo: string;
  method: "POST";
  path: string;
  priceUsd: string;
  inputExample: unknown;
}

export class ServiceHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ServiceHttpError";
  }
}

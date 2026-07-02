import type { AnyServiceDefinition } from "../types.js";
import { domainExtractService } from "./domainExtract.js";
import { repoAuditService } from "./repoAudit.js";
import { researchDirectiveService } from "./researchDirective.js";
import { reviewImageBatchService } from "./reviewImageBatch.js";
import { sourcePacketService } from "./sourcePacket.js";

export const services: AnyServiceDefinition[] = [
  sourcePacketService,
  researchDirectiveService,
  repoAuditService,
  domainExtractService,
  reviewImageBatchService
] as const;

export function findService(path: string): AnyServiceDefinition | undefined {
  return services.find((service) => service.path === path);
}

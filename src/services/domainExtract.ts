import { z } from "zod";
import type { ServiceDefinition } from "../types.js";
import { clamp, keywordIncludes, markdownList, sentence, toList } from "../utils.js";

const domainExtractInputSchema = z
  .object({
    projectName: z.string().min(2),
    description: z.string().min(10),
    repoTree: z.array(z.string().min(1)).max(300).optional(),
    constraints: z.array(z.string().min(1)).max(12).optional()
  })
  .strict();

type DomainExtractInput = z.infer<typeof domainExtractInputSchema>;

interface DomainExtractResult {
  projectName: string;
  domains: string[];
  subdomains: Record<string, string[]>;
  kitCandidates: string[];
  extractionConfidence: number;
  mergeNotes: string[];
}

export const domainExtractService: ServiceDefinition<
  DomainExtractInput,
  DomainExtractResult
> = {
  id: "domain-extract",
  path: "/api/v1/domain-extract",
  operationId: "createDomainExtract",
  title: "Domain Extractor API",
  summary: "Extract domains, subdomains, and kit candidates from an app idea.",
  description:
    "Distills NexusRealtime-Automations domain extraction into a small endpoint that maps a project description into product domains, subdomains, kit candidates, and confidence notes.",
  sourceProduct: "NexusRealtime-Automations",
  sourceRepo: "LuminaryLabs-Dev/NexusRealtime-Automations",
  priceEnvVar: "X402_PRICE_DOMAIN_EXTRACT_USD",
  defaultPriceUsd: "0.05",
  inputSchema: domainExtractInputSchema,
  inputJsonSchema: {
    type: "object",
    additionalProperties: false,
    required: ["projectName", "description"],
    properties: {
      projectName: { type: "string", minLength: 2 },
      description: { type: "string", minLength: 10 },
      repoTree: {
        type: "array",
        maxItems: 300,
        items: { type: "string", minLength: 1 }
      },
      constraints: {
        type: "array",
        maxItems: 12,
        items: { type: "string", minLength: 1 }
      }
    }
  },
  outputJsonSchema: {
    type: "object",
    required: [
      "projectName",
      "domains",
      "subdomains",
      "kitCandidates",
      "extractionConfidence",
      "mergeNotes"
    ],
    properties: {
      projectName: { type: "string" },
      domains: { type: "array", items: { type: "string" } },
      subdomains: { type: "object" },
      kitCandidates: { type: "array", items: { type: "string" } },
      extractionConfidence: { type: "number", minimum: 0, maximum: 1 },
      mergeNotes: { type: "array", items: { type: "string" } }
    }
  },
  sampleInput: {
    projectName: "x402 service catalog",
    description:
      "A paid API catalog that lets agents buy sourcing, research, GitHub audit, domain extraction, and image review packets.",
    repoTree: ["src/server.ts", "src/services/sourcePacket.ts", "docs/x402scan-listing.md"],
    constraints: ["keep services small", "make discovery agent-friendly"]
  },
  async build({ input }) {
    const text = `${input.projectName} ${input.description} ${(input.repoTree ?? []).join(" ")}`;
    const domains = new Set<string>(["service-runtime", "agent-discovery"]);

    if (keywordIncludes(text, ["payment", "x402", "price", "wallet"])) {
      domains.add("payment-gate");
    }
    if (keywordIncludes(text, ["image", "review", "visual", "batch"])) {
      domains.add("review-workflow");
    }
    if (keywordIncludes(text, ["repo", "github", "workflow", "audit"])) {
      domains.add("repo-operations");
    }
    if (keywordIncludes(text, ["research", "source", "evidence", "directive"])) {
      domains.add("research-packets");
    }

    const domainList = Array.from(domains);
    const subdomains = Object.fromEntries(
      domainList.map((domain) => [
        domain,
        {
          "service-runtime": ["route contracts", "validation", "packet persistence"],
          "agent-discovery": ["catalog", "OpenAPI", "sample payloads"],
          "payment-gate": ["mock mode", "testnet config", "payment metadata"],
          "review-workflow": ["rubric scoring", "reject reasons", "product notes"],
          "repo-operations": ["approval gates", "secret scan", "workflow proof"],
          "research-packets": ["evidence trail", "directive tasks", "acceptance criteria"]
        }[domain] ?? ["intake", "processing", "handoff"]
      ])
    );

    const constraints = toList(input.constraints, ["keep output actionable"]);
    const kitCandidates = [
      "validated-route-kit",
      "packet-writer-kit",
      "openapi-discovery-kit",
      ...domainList.map((domain) => `${domain}-kit`)
    ];
    const confidence = clamp(0.48 + domainList.length * 0.08 + (input.repoTree ? 0.12 : 0), 0.1, 0.92);
    const mergeNotes = [
      "Keep route contracts and OpenAPI generation in one shared discovery kit.",
      "Split payment middleware from service business logic.",
      ...constraints.map((constraint) => `Constraint preserved: ${constraint}`)
    ];

    const markdown = [
      `# Domain Extract: ${input.projectName}`,
      "",
      sentence(input.description, "No description supplied."),
      "",
      "## Domains",
      markdownList(domainList),
      "",
      "## Kit Candidates",
      markdownList(kitCandidates),
      "",
      `Confidence: ${confidence.toFixed(2)}`
    ].join("\n");

    return {
      result: {
        projectName: input.projectName,
        domains: domainList,
        subdomains,
        kitCandidates,
        extractionConfidence: Number(confidence.toFixed(2)),
        mergeNotes
      },
      markdown,
      nextActions: [
        "Choose one kit candidate for the first implementation pass.",
        "Keep payment and service logic separated.",
        "Run a second pass after real repo tree inspection."
      ]
    };
  }
};

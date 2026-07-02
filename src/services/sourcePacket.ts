import { z } from "zod";
import type { ServiceDefinition } from "../types.js";
import { markdownList, sentence, toList } from "../utils.js";

const sourcePacketInputSchema = z
  .object({
    target: z.string().min(2),
    angle: z.string().min(2).optional(),
    constraints: z.array(z.string().min(1)).max(12).optional(),
    sourceUrls: z.array(z.string().url()).max(20).optional()
  })
  .strict();

type SourcePacketInput = z.infer<typeof sourcePacketInputSchema>;

interface SourcePacketResult {
  target: string;
  angle: string;
  sourcingPlan: string[];
  evidenceChecklist: string[];
  monetizablePacketOutline: string[];
  riskFlags: string[];
}

export const sourcePacketService: ServiceDefinition<
  SourcePacketInput,
  SourcePacketResult
> = {
  id: "source-packet",
  path: "/api/v1/source-packet",
  operationId: "createSourcePacket",
  title: "SourcePacket API",
  summary: "Build a sourcing research packet for a target object or lead.",
  description:
    "Distills NexusSourceIt into a small paid endpoint that turns a target and constraints into a sourcing plan, evidence checklist, and monetizable packet outline.",
  sourceProduct: "NexusSourceIt",
  sourceRepo: "LuminaryLabs-Dev/NexusSourceIt",
  priceEnvVar: "X402_PRICE_SOURCE_PACKET_USD",
  defaultPriceUsd: "0.05",
  inputSchema: sourcePacketInputSchema,
  inputJsonSchema: {
    type: "object",
    additionalProperties: false,
    required: ["target"],
    properties: {
      target: { type: "string", minLength: 2 },
      angle: { type: "string", minLength: 2 },
      constraints: {
        type: "array",
        maxItems: 12,
        items: { type: "string", minLength: 1 }
      },
      sourceUrls: {
        type: "array",
        maxItems: 20,
        items: { type: "string", format: "uri" }
      }
    }
  },
  outputJsonSchema: {
    type: "object",
    required: [
      "target",
      "angle",
      "sourcingPlan",
      "evidenceChecklist",
      "monetizablePacketOutline",
      "riskFlags"
    ],
    properties: {
      target: { type: "string" },
      angle: { type: "string" },
      sourcingPlan: { type: "array", items: { type: "string" } },
      evidenceChecklist: { type: "array", items: { type: "string" } },
      monetizablePacketOutline: { type: "array", items: { type: "string" } },
      riskFlags: { type: "array", items: { type: "string" } }
    }
  },
  sampleInput: {
    target: "vintage SpiritScape split-face wolf shirt",
    angle: "find comparable suppliers and provenance clues",
    constraints: ["avoid marketplace spam", "preserve source trail"],
    sourceUrls: ["https://example.com/reference/wolf-shirt"]
  },
  async build({ input }) {
    const angle = sentence(input.angle, "source validation and market comparables");
    const constraints = toList(input.constraints, [
      "separate raw leads from verified candidates",
      "prefer sources with provenance, inventory, and price evidence"
    ]);
    const leadCount = input.sourceUrls?.length ?? 0;

    const sourcingPlan = [
      `Define acceptance traits for ${input.target}.`,
      `Search route: ${angle}.`,
      "Collect candidate vendors, comparable listings, and provenance references.",
      "Score each candidate on fit, trust, price, and restartability.",
      "Prepare a human approval checkpoint before any real-world purchase or outreach."
    ];

    const evidenceChecklist = [
      "candidate source URL",
      "price or availability signal",
      "visual or feature match",
      "vendor/contact identity",
      "timestamped capture note",
      ...constraints.map((constraint) => `constraint: ${constraint}`)
    ];

    const monetizablePacketOutline = [
      "target definition",
      `${leadCount} starter lead${leadCount === 1 ? "" : "s"}`,
      "search routes and rejected routes",
      "candidate comparison table",
      "approval-needed next move"
    ];

    const riskFlags = [
      leadCount === 0
        ? "No starter URLs supplied; first pass should focus on lead discovery."
        : "Starter URLs supplied; verify freshness before ranking.",
      "Do not infer licensing, authenticity, or vendor reliability without evidence."
    ];

    const markdown = [
      `# SourcePacket: ${input.target}`,
      "",
      `Angle: ${angle}`,
      "",
      "## Sourcing Plan",
      markdownList(sourcingPlan),
      "",
      "## Evidence Checklist",
      markdownList(evidenceChecklist),
      "",
      "## Packet Outline",
      markdownList(monetizablePacketOutline)
    ].join("\n");

    return {
      result: {
        target: input.target,
        angle,
        sourcingPlan,
        evidenceChecklist,
        monetizablePacketOutline,
        riskFlags
      },
      markdown,
      nextActions: [
        "Add at least three candidate leads.",
        "Verify candidate evidence before outreach or purchase.",
        "Convert strongest lead into a proposal ticket if action is needed."
      ]
    };
  }
};

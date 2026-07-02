import { z } from "zod";
import type { ServiceDefinition } from "../types.js";
import { markdownList, sentence, toList } from "../utils.js";

const researchDirectiveInputSchema = z
  .object({
    objective: z.string().min(4),
    audience: z.string().min(2).optional(),
    deliverable: z.string().min(2).optional(),
    constraints: z.array(z.string().min(1)).max(12).optional()
  })
  .strict();

type ResearchDirectiveInput = z.infer<typeof researchDirectiveInputSchema>;

interface DirectiveTask {
  id: string;
  title: string;
  status: "todo";
}

interface ResearchDirectiveResult {
  directiveSlug: string;
  objective: string;
  audience: string;
  deliverable: string;
  folderPlan: string[];
  tasks: DirectiveTask[];
  acceptanceCriteria: string[];
  statusPacket: {
    active: boolean;
    blocked: boolean;
    currentStep: string;
  };
}

export const researchDirectiveService: ServiceDefinition<
  ResearchDirectiveInput,
  ResearchDirectiveResult
> = {
  id: "research-directive",
  path: "/api/v1/research-directive",
  operationId: "createResearchDirective",
  title: "ResearchDirective API",
  summary: "Turn a research goal into a durable directive plan.",
  description:
    "Distills OpenResearch into a paid endpoint that converts an objective into a directive folder plan, task list, acceptance criteria, and status packet.",
  sourceProduct: "OpenResearch",
  sourceRepo: "LuminaryLabs-Dev/OpenResearch",
  priceEnvVar: "X402_PRICE_RESEARCH_DIRECTIVE_USD",
  defaultPriceUsd: "0.05",
  inputSchema: researchDirectiveInputSchema,
  inputJsonSchema: {
    type: "object",
    additionalProperties: false,
    required: ["objective"],
    properties: {
      objective: { type: "string", minLength: 4 },
      audience: { type: "string", minLength: 2 },
      deliverable: { type: "string", minLength: 2 },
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
      "directiveSlug",
      "objective",
      "audience",
      "deliverable",
      "folderPlan",
      "tasks",
      "acceptanceCriteria",
      "statusPacket"
    ],
    properties: {
      directiveSlug: { type: "string" },
      objective: { type: "string" },
      audience: { type: "string" },
      deliverable: { type: "string" },
      folderPlan: { type: "array", items: { type: "string" } },
      tasks: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "title", "status"],
          properties: {
            id: { type: "string" },
            title: { type: "string" },
            status: { type: "string" }
          }
        }
      },
      acceptanceCriteria: { type: "array", items: { type: "string" } },
      statusPacket: { type: "object" }
    }
  },
  sampleInput: {
    objective: "Research which x402 services agents would pay for first",
    audience: "builder deciding what to launch",
    deliverable: "ranked opportunity brief",
    constraints: ["prefer services with immediate API value"]
  },
  async build({ input }) {
    const audience = sentence(input.audience, "operator or agent consuming the research");
    const deliverable = sentence(input.deliverable, "research packet with decisions and next actions");
    const constraints = toList(input.constraints, [
      "make findings restartable",
      "separate facts, assumptions, and decisions"
    ]);
    const directiveSlug = input.objective
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 64);

    const folderPlan = [
      `ResearchDirectives/${directiveSlug}/brief.md`,
      `ResearchDirectives/${directiveSlug}/status.json`,
      `ResearchDirectives/${directiveSlug}/evidence.md`,
      `ResearchDirectives/${directiveSlug}/.TICKETS/TKT-0001.md`
    ];

    const tasks: DirectiveTask[] = [
      { id: "TKT-0001", title: "Define objective, audience, and done criteria.", status: "todo" },
      { id: "TKT-0002", title: "Gather source evidence and label confidence.", status: "todo" },
      { id: "TKT-0003", title: "Write the deliverable and unresolved questions.", status: "todo" }
    ];

    const acceptanceCriteria = [
      `Deliverable is useful to ${audience}.`,
      `Output format is ${deliverable}.`,
      "Evidence links and assumptions are separated.",
      ...constraints.map((constraint) => `Constraint satisfied: ${constraint}`)
    ];

    const markdown = [
      `# ResearchDirective: ${directiveSlug}`,
      "",
      `Objective: ${input.objective}`,
      `Audience: ${audience}`,
      `Deliverable: ${deliverable}`,
      "",
      "## Folder Plan",
      markdownList(folderPlan),
      "",
      "## Tasks",
      markdownList(tasks.map((task) => `${task.id}: ${task.title}`)),
      "",
      "## Acceptance Criteria",
      markdownList(acceptanceCriteria)
    ].join("\n");

    return {
      result: {
        directiveSlug,
        objective: input.objective,
        audience,
        deliverable,
        folderPlan,
        tasks,
        acceptanceCriteria,
        statusPacket: {
          active: true,
          blocked: false,
          currentStep: "Create directive folder and complete TKT-0001."
        }
      },
      markdown,
      nextActions: [
        "Create the directive folder only if the operator approves persistence.",
        "Assign TKT-0001 to the next research worker.",
        "Append evidence before conclusions."
      ]
    };
  }
};

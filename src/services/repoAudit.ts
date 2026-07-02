import { z } from "zod";
import type { ServiceDefinition } from "../types.js";
import { markdownList, sentence, toList } from "../utils.js";

const repoAuditInputSchema = z
  .object({
    repoUrl: z.string().url().optional(),
    repoName: z.string().min(2).optional(),
    focus: z.string().min(2).optional(),
    fileTree: z.array(z.string().min(1)).max(200).optional(),
    notes: z.string().min(1).optional()
  })
  .strict()
  .refine((input) => input.repoUrl || input.repoName, {
    message: "repoUrl or repoName is required"
  });

type RepoAuditInput = z.infer<typeof repoAuditInputSchema>;

interface RepoAuditResult {
  targetRepo: string;
  focus: string;
  auditFindings: string[];
  approvalGates: string[];
  riskRegister: string[];
  suggestedWorkflowPacket: string[];
}

export const repoAuditService: ServiceDefinition<RepoAuditInput, RepoAuditResult> = {
  id: "repo-audit",
  path: "/api/v1/repo-audit",
  operationId: "createRepoAudit",
  title: "GitHub Ops Packet",
  summary: "Produce an approval-gated repo audit packet.",
  description:
    "Distills NexusGitHubManager into a small endpoint for repo-readiness audits, risk notes, approval gates, and safe workflow packet suggestions.",
  sourceProduct: "NexusGitHubManager",
  sourceRepo: "LuminaryLabs-Dev/NexusGitHubManager",
  priceEnvVar: "X402_PRICE_REPO_AUDIT_USD",
  defaultPriceUsd: "0.05",
  inputSchema: repoAuditInputSchema,
  inputJsonSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      repoUrl: { type: "string", format: "uri" },
      repoName: { type: "string", minLength: 2 },
      focus: { type: "string", minLength: 2 },
      fileTree: {
        type: "array",
        maxItems: 200,
        items: { type: "string", minLength: 1 }
      },
      notes: { type: "string", minLength: 1 }
    },
    anyOf: [{ required: ["repoUrl"] }, { required: ["repoName"] }]
  },
  outputJsonSchema: {
    type: "object",
    required: [
      "targetRepo",
      "focus",
      "auditFindings",
      "approvalGates",
      "riskRegister",
      "suggestedWorkflowPacket"
    ],
    properties: {
      targetRepo: { type: "string" },
      focus: { type: "string" },
      auditFindings: { type: "array", items: { type: "string" } },
      approvalGates: { type: "array", items: { type: "string" } },
      riskRegister: { type: "array", items: { type: "string" } },
      suggestedWorkflowPacket: { type: "array", items: { type: "string" } }
    }
  },
  sampleInput: {
    repoName: "LuminaryLabs-Dev/example-service",
    focus: "release readiness and secret safety",
    fileTree: ["README.md", "package.json", "src/server.ts", ".github/workflows/ci.yml"],
    notes: "Need a concise safety-first audit before making a PR."
  },
  async build({ input }) {
    const targetRepo = input.repoUrl ?? input.repoName ?? "unknown repo";
    const focus = sentence(input.focus, "repo safety, release readiness, and approval gates");
    const fileTree = toList(input.fileTree, ["README.md", "package.json or equivalent", "source root"]);
    const hasWorkflow = fileTree.some((entry) => entry.includes(".github/workflows"));
    const hasEnvExample = fileTree.some((entry) => entry.endsWith(".env.example"));
    const hasReadme = fileTree.some((entry) => entry.toLowerCase().endsWith("readme.md"));

    const auditFindings = [
      hasReadme ? "README surface exists." : "README is missing from supplied file tree.",
      hasWorkflow ? "Workflow surface exists and needs status proof." : "No workflow path supplied.",
      hasEnvExample ? ".env.example exists for safe configuration." : "No .env.example supplied.",
      input.notes ? "Operator notes supplied and should be preserved in the audit packet." : "No operator notes supplied."
    ];

    const approvalGates = [
      "Block destructive file operations unless explicitly approved.",
      "Block push to default branch unless requested and verified.",
      "Run tracked-file and secret-risk checks before commit.",
      "Require build/test proof before readiness claims."
    ];

    const riskRegister = [
      "File tree input can miss hidden files; inspect `.github`, `.agent`, and dotfiles before action.",
      "Repo readiness cannot be claimed from metadata alone.",
      "Secrets must be redacted before any workflow packet is stored."
    ];

    const suggestedWorkflowPacket = [
      `target: ${targetRepo}`,
      `focus: ${focus}`,
      "mode: audit-first",
      "writes: approval-gated",
      "required-proof: build/test/status plus secret scan"
    ];

    const markdown = [
      `# GitHub Ops Packet: ${targetRepo}`,
      "",
      `Focus: ${focus}`,
      "",
      "## Findings",
      markdownList(auditFindings),
      "",
      "## Approval Gates",
      markdownList(approvalGates),
      "",
      "## Risk Register",
      markdownList(riskRegister)
    ].join("\n");

    return {
      result: {
        targetRepo,
        focus,
        auditFindings,
        approvalGates,
        riskRegister,
        suggestedWorkflowPacket
      },
      markdown,
      nextActions: [
        "Inspect the live repo before making any write.",
        "Run the existing build/test command if present.",
        "Open a PR branch instead of pushing to default branch unless approved."
      ]
    };
  }
};

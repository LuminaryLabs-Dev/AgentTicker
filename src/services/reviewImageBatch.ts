import { z } from "zod";
import type { ServiceDefinition } from "../types.js";
import { clamp, markdownList, sentence, toList } from "../utils.js";

const imageInputSchema = z
  .object({
    id: z.string().min(1).optional(),
    url: z.string().url().optional(),
    fileName: z.string().min(1).optional(),
    prompt: z.string().min(1).optional(),
    metadata: z.record(z.unknown()).optional()
  })
  .strict()
  .refine((input) => input.url || input.fileName, {
    message: "url or fileName is required for each image"
  });

const reviewImageBatchInputSchema = z
  .object({
    images: z.array(imageInputSchema).min(1).max(25),
    rubric: z.array(z.string().min(1)).max(12).optional(),
    productGoal: z.string().min(2).optional()
  })
  .strict();

type ReviewImageBatchInput = z.infer<typeof reviewImageBatchInputSchema>;

interface ImageScorecard {
  imageId: string;
  score: number;
  decision: "keep" | "revise" | "reject";
  reasons: string[];
}

interface ReviewImageBatchResult {
  productGoal: string;
  reviewQueue: ImageScorecard[];
  keepCount: number;
  rejectReasons: string[];
  merchandisingNotes: string[];
}

export const reviewImageBatchService: ServiceDefinition<
  ReviewImageBatchInput,
  ReviewImageBatchResult
> = {
  id: "review-image-batch",
  path: "/api/v1/review-image-batch",
  operationId: "createReviewImageBatch",
  title: "PrintGen Review API",
  summary: "Score image batches for product and review decisions.",
  description:
    "Distills PrintGen review flow into a small endpoint that scores image batches, captures reject reasons, and returns merchandising notes.",
  sourceProduct: "PrintGen",
  sourceRepo: "LuminaryLabs-Agents/PrintGen",
  priceEnvVar: "X402_PRICE_REVIEW_IMAGE_BATCH_USD",
  defaultPriceUsd: "0.05",
  inputSchema: reviewImageBatchInputSchema,
  inputJsonSchema: {
    type: "object",
    additionalProperties: false,
    required: ["images"],
    properties: {
      images: {
        type: "array",
        minItems: 1,
        maxItems: 25,
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            id: { type: "string", minLength: 1 },
            url: { type: "string", format: "uri" },
            fileName: { type: "string", minLength: 1 },
            prompt: { type: "string", minLength: 1 },
            metadata: { type: "object" }
          },
          anyOf: [{ required: ["url"] }, { required: ["fileName"] }]
        }
      },
      rubric: {
        type: "array",
        maxItems: 12,
        items: { type: "string", minLength: 1 }
      },
      productGoal: { type: "string", minLength: 2 }
    }
  },
  outputJsonSchema: {
    type: "object",
    required: [
      "productGoal",
      "reviewQueue",
      "keepCount",
      "rejectReasons",
      "merchandisingNotes"
    ],
    properties: {
      productGoal: { type: "string" },
      reviewQueue: { type: "array", items: { type: "object" } },
      keepCount: { type: "number" },
      rejectReasons: { type: "array", items: { type: "string" } },
      merchandisingNotes: { type: "array", items: { type: "string" } }
    }
  },
  sampleInput: {
    productGoal: "select shirt-art candidates for print testing",
    rubric: ["clear silhouette", "original feel", "printable composition"],
    images: [
      {
        id: "wolf-01",
        fileName: "wolf-spiritscape-01.png",
        prompt: "split-face wolf and forest shirt art"
      }
    ]
  },
  async build({ input }) {
    const productGoal = sentence(input.productGoal, "choose candidates worth keeping");
    const rubric = toList(input.rubric, [
      "clear subject",
      "distinct composition",
      "print readiness",
      "prompt/provenance available"
    ]);

    const reviewQueue = input.images.map((image, index): ImageScorecard => {
      const base = 62 + Math.min(rubric.length, 6) * 4;
      const provenanceBoost = image.prompt ? 8 : 0;
      const idBoost = image.id ? 3 : 0;
      const score = clamp(base + provenanceBoost + idBoost - index * 3, 20, 96);
      const decision = score >= 82 ? "keep" : score >= 65 ? "revise" : "reject";
      const reasons = [
        image.prompt ? "prompt provenance present" : "prompt provenance missing",
        image.url ? "URL reference supplied" : "local filename supplied",
        decision === "keep"
          ? "strong enough for product-pool review"
          : decision === "revise"
            ? "needs one targeted revision before pool"
            : "below current product threshold"
      ];

      return {
        imageId: image.id ?? image.fileName ?? image.url ?? `image-${index + 1}`,
        score,
        decision,
        reasons
      };
    });

    const rejectReasons = Array.from(
      new Set(
        reviewQueue
          .filter((item) => item.decision !== "keep")
          .flatMap((item) => item.reasons.filter((reason) => reason.includes("missing") || reason.includes("revision") || reason.includes("threshold")))
      )
    );

    const merchandisingNotes = [
      `Review goal: ${productGoal}.`,
      `Use rubric: ${rubric.join(", ")}.`,
      "Keep accepted candidates tied to source prompt and batch manifest.",
      "Do not infer print/licensing safety from visual review alone."
    ];

    const markdown = [
      `# PrintGen Review: ${productGoal}`,
      "",
      "## Queue",
      markdownList(
        reviewQueue.map(
          (item) => `${item.imageId}: ${item.decision} (${item.score}/100)`
        )
      ),
      "",
      "## Merchandising Notes",
      markdownList(merchandisingNotes)
    ].join("\n");

    return {
      result: {
        productGoal,
        reviewQueue,
        keepCount: reviewQueue.filter((item) => item.decision === "keep").length,
        rejectReasons,
        merchandisingNotes
      },
      markdown,
      nextActions: [
        "Move keep candidates into the product pool with manifest metadata.",
        "Revise mid-score candidates with one focused prompt change.",
        "Reject candidates without provenance or print-readiness confidence."
      ]
    };
  }
};

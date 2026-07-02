import { createHash, randomUUID } from "node:crypto";

export function createRunId(serviceId: string, now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  return `${serviceId}-${stamp}-${randomUUID().slice(0, 8)}`;
}

export function hashInput(value: unknown): string {
  const stable = JSON.stringify(sortObject(value));
  return `sha256:${createHash("sha256").update(stable).digest("hex")}`;
}

export function toList(value: string[] | undefined, fallback: string[]): string[] {
  const cleaned = (value ?? []).map((item) => item.trim()).filter(Boolean);
  return cleaned.length > 0 ? Array.from(new Set(cleaned)) : fallback;
}

export function sentence(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

export function keywordIncludes(value: string, keywords: string[]): boolean {
  const lower = value.toLowerCase();
  return keywords.some((keyword) => lower.includes(keyword));
}

export function markdownList(items: string[]): string {
  return items.map((item) => `- ${item}`).join("\n");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function sortObject(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortObject);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nested]) => [key, sortObject(nested)])
    );
  }

  return value;
}

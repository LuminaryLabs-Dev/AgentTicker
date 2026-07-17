import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ServicePacket } from "./types.js";

const RUNS_ROOT = path.resolve(process.cwd(), "data", "runs");

export function packetArtifactPath(serviceId: string, runId: string): string {
  return path.relative(process.cwd(), path.join(RUNS_ROOT, serviceId, runId, "packet.json"));
}

export async function persistPacket<TResult>(
  serviceId: string,
  packet: ServicePacket<TResult>
): Promise<string> {
  const dir = path.join(RUNS_ROOT, serviceId, packet.runId);
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, "packet.json");
  await writeFile(filePath, `${JSON.stringify(packet, null, 2)}\n`, "utf8");
  return path.relative(process.cwd(), filePath);
}

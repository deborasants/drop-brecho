import type { DropStatus } from "@/lib/drop-data";

/** Entrada na sala só quando o drop está ao vivo. */
export function isEntryOpen(drop: { status: DropStatus }) {
  return drop.status === "live";
}

import Link from "next/link";
import { AdminCard } from "@/components/admin-card";
import { StartDropButton } from "@/components/start-drop-button";
import { dropStatusLabel, type DropSummary } from "@/lib/drop-data";
import { formatWhen } from "@/lib/format";

export function AdminDropList({
  drops,
  hrefFor,
}: {
  drops: DropSummary[];
  hrefFor: (dropId: number) => string;
}) {
  if (drops.length === 0) {
    return null;
  }

  const columns =
    "sm:grid sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.45fr)_8.5rem_16rem] sm:items-center sm:gap-x-3";

  return (
    <AdminCard className="overflow-hidden p-0">
      <div
        className={`hidden border-b border-black/10 px-4 py-3 text-xs uppercase tracking-[0.14em] text-shop-muted ${columns}`}
      >
        <span>Drop</span>
        <span>Quando</span>
        <span>Estado</span>
        <span className="sr-only">Ações</span>
      </div>
      <ul>
        {drops.map((drop) => (
          <li
            key={drop.id}
            className={`flex flex-col gap-3 border-b border-black/5 px-4 py-3 last:border-b-0 ${columns}`}
          >
            <p className="font-medium text-shop-ink">{drop.title}</p>
            <p className="text-sm capitalize text-shop-muted">{formatWhen(drop.scheduledFor)}</p>
            <p className="text-sm text-shop-accent">{dropStatusLabel(drop.status)}</p>
            <div className="flex items-center justify-end gap-2">
              {drop.status === "scheduled" ? <StartDropButton dropId={drop.id} /> : null}
              <Link
                href={drop.status === "ended" ? `/admin/fila/${drop.id}` : hrefFor(drop.id)}
                className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-shop-ink px-4 text-sm text-white"
              >
                {drop.status === "ended" ? "Fila de atendimento" : "Editar"}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </AdminCard>
  );
}

import { AdminCard } from "@/components/admin-card";
import { DropListActions } from "@/components/drop-list-actions";
import { dropStatusLabel, type DropStatus, type DropSummary } from "@/lib/drop-data";
import { formatWhen } from "@/lib/format";

const statusTone: Record<DropStatus, string> = {
  scheduled: "bg-[#f8ecd4] text-[#8a5a12]",
  live: "bg-[#e3f3e6] text-[#1f7a45]",
  ended: "bg-[#efeae4] text-[#6f675f]",
};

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
    "sm:grid sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.45fr)_8.5rem_3rem] sm:items-center sm:gap-x-3";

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
            <p>
              <span className={`inline-flex rounded-full px-2.5 py-0.5 text-sm ${statusTone[drop.status]}`}>
                {dropStatusLabel(drop.status)}
              </span>
            </p>
            <DropListActions dropId={drop.id} status={drop.status} href={hrefFor(drop.id)} />
          </li>
        ))}
      </ul>
    </AdminCard>
  );
}

import Link from "next/link";
import { AdminCard } from "@/components/admin-card";
import { dropStatusLabel, type DropSummary } from "@/lib/drop-data";
import { formatWhen } from "@/lib/format";

export function AdminDropList({
  drops,
  hrefFor,
  selectedId,
}: {
  drops: DropSummary[];
  hrefFor: (dropId: number) => string;
  selectedId?: number | null;
}) {
  if (drops.length === 0) {
    return <AdminCard><p className="text-sm text-[#5c534c]">Nenhum drop ainda.</p></AdminCard>;
  }

  return (
    <AdminCard className="overflow-hidden p-0">
      <div className="hidden border-b border-black/10 px-4 py-3 text-xs uppercase tracking-[0.14em] text-[#5c534c] sm:grid sm:grid-cols-[1.2fr_1.4fr_0.7fr]">
        <span>Drop</span>
        <span>Quando</span>
        <span>Estado</span>
      </div>
      <ul>
        {drops.map((drop) => {
          const selected = selectedId === drop.id;
          return (
            <li key={drop.id} className="border-b border-black/5 last:border-b-0">
              <Link
                href={hrefFor(drop.id)}
                className={`block px-4 py-3 transition hover:bg-black/[0.03] sm:grid sm:grid-cols-[1.2fr_1.4fr_0.7fr] sm:items-center sm:gap-3 ${
                  selected ? "bg-[#9c4a32]/[0.06]" : ""
                }`}
              >
                <p className="font-medium text-[#241c18]">{drop.title}</p>
                <p className="mt-1 text-sm capitalize text-[#5c534c] sm:mt-0">
                  {formatWhen(drop.scheduledFor)}
                </p>
                <p className="mt-1 text-sm text-[#9c4a32] sm:mt-0">{dropStatusLabel(drop.status)}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </AdminCard>
  );
}

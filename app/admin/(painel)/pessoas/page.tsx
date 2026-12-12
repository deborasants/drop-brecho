import Link from "next/link";
import { AdminCard } from "@/components/admin-card";
import { AdminPageHeader } from "@/components/admin-page-header";
import { StandingButtons } from "@/components/standing-buttons";
import type { Standing } from "@/lib/drop-data";
import { formatWhatsapp } from "@/lib/phone";
import { createServiceClient } from "@/lib/supabase/service";

const HIGHLIGHT_AT = 3;

function addCounts(counts: Map<number, number>, rows: { participant_id: number }[] | null) {
  for (const row of rows ?? []) {
    counts.set(row.participant_id, (counts.get(row.participant_id) ?? 0) + 1);
  }
}

export default async function DesistentesPage() {
  const supabase = createServiceClient();
  const [{ data: people }, { data: queueWithdrawals }, { data: purchaseWithdrawals }] = await Promise.all([
    supabase.from("participants").select("id, name, whatsapp, standing"),
    supabase.from("queue_entries").select("participant_id").eq("status", "withdrawn"),
    supabase.from("client_events").select("participant_id").eq("kind", "withdrew"),
  ]);

  const withdrawals = new Map<number, number>();
  addCounts(withdrawals, queueWithdrawals);
  addCounts(withdrawals, purchaseWithdrawals);

  const desistentes = (people ?? [])
    .map((person) => ({
      id: person.id,
      name: person.name,
      whatsapp: person.whatsapp,
      standing: person.standing as Standing,
      count: withdrawals.get(person.id) ?? 0,
    }))
    .filter((person) => person.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pt-BR"));

  return (
    <div className="space-y-6">
      <Link href="/admin" className="text-sm text-shop-muted underline underline-offset-4">
        ← Drops
      </Link>
      <AdminPageHeader
        title="Desistentes"
        description="Quem desistiu de uma vaga no drop ou da compra. Escolha a prioridade na próxima fila. A partir de três desistências, o card fica em destaque."
      />
      {desistentes.length === 0 ? (
        <AdminCard>
          <p className="text-sm text-shop-muted">Nenhuma desistência registrada.</p>
        </AdminCard>
      ) : (
        <ul className="space-y-3">
          {desistentes.map((person) => {
            const highlighted = person.count >= HIGHLIGHT_AT;
            const countLabel = person.count === 1 ? "1 desistência" : `${person.count} desistências`;
            return (
              <li key={person.id}>
                <AdminCard className={highlighted ? "border-shop-accent bg-[#fdf4ef]" : ""}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/pessoas/${person.id}`}
                      className={`font-medium underline-offset-4 hover:underline ${highlighted ? "text-shop-accent" : "text-shop-ink"}`}
                    >
                      {person.name}
                    </Link>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs ${
                        highlighted ? "bg-shop-accent text-white" : "bg-shop-paper text-shop-muted"
                      }`}
                    >
                      {countLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-shop-muted">
                    <Link href={`/admin/pessoas/${person.id}`} className="underline-offset-4 hover:underline">
                      {formatWhatsapp(person.whatsapp)}
                    </Link>
                  </p>
                  <div className="mt-3">
                    <StandingButtons participantId={person.id} standing={person.standing} />
                  </div>
                </AdminCard>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

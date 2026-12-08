import { AdminCard } from "@/components/admin-card";
import { AdminPageHeader } from "@/components/admin-page-header";
import { CallLink } from "@/components/call-link";
import { dropStatusLabel, type DropStatus } from "@/lib/drop-data";
import { formatBRL, formatWhen } from "@/lib/format";
import { createServiceClient } from "@/lib/supabase/service";
import { saleMessage, whatsappHref } from "@/lib/whatsapp";

export default async function RelatoriosPage() {
  const supabase = createServiceClient();
  const [{ data: drops }, { data: sales }, { data: queue }, { data: people }] = await Promise.all([
    supabase.from("drops").select("id, title, status, scheduled_for, starts_at").order("id", { ascending: false }),
    supabase
      .from("sales")
      .select("id, drop_id, piece_id, queue_entry_id, called_at, participants(name, whatsapp), pieces(name, price)")
      .order("called_at", { ascending: false }),
    supabase.from("queue_entries").select("id, status, piece_id"),
    supabase.from("participants").select("standing"),
  ]);

  const pieceIds = [...new Set((queue ?? []).map((row) => row.piece_id))];
  const { data: pieces } = pieceIds.length
    ? await supabase.from("pieces").select("id, drop_id").in("id", pieceIds)
    : { data: [] };
  const pieceDrop = new Map((pieces ?? []).map((piece) => [piece.id, piece.drop_id]));

  const counts = new Map<number, { waiting: number; withdrawn: number; called: number }>();
  for (const row of queue ?? []) {
    const dropId = pieceDrop.get(row.piece_id);
    if (!dropId) continue;
    const current = counts.get(dropId) ?? { waiting: 0, withdrawn: 0, called: 0 };
    current[row.status as "waiting" | "withdrawn" | "called"] += 1;
    counts.set(dropId, current);
  }

  const reduced = (people ?? []).filter((person) => person.standing === "reduced").length;
  const blocked = (people ?? []).filter((person) => person.standing === "blocked").length;

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Relatórios"
        description="Histórico dos drops, das desistências e das vendas encaminhadas no WhatsApp."
      />

      <div className="grid gap-3">
        <Stat label="Drops" value={String(drops?.length ?? 0)} />
        <Stat label="Prioridade reduzida" value={String(reduced)} />
        <Stat label="Lista negra" value={String(blocked)} />
      </div>

      <AdminCard className="overflow-hidden p-0">
        <div className="hidden border-b border-black/10 px-4 py-3 text-xs uppercase tracking-[0.14em] text-[#5c534c] md:grid md:grid-cols-[1.2fr_1.5fr_0.7fr_0.5fr_0.7fr_0.6fr]">
          <span>Drop</span>
          <span>Quando</span>
          <span>Estado</span>
          <span>Na fila</span>
          <span>Desistências</span>
          <span>Chamadas</span>
        </div>
        <ul>
          {(drops ?? []).map((drop) => {
            const row = counts.get(drop.id) ?? { waiting: 0, withdrawn: 0, called: 0 };
            return (
              <li
                key={drop.id}
                className="border-b border-black/5 px-4 py-3 last:border-b-0 md:grid md:grid-cols-[1.2fr_1.5fr_0.7fr_0.5fr_0.7fr_0.6fr] md:items-center md:gap-2"
              >
                <p className="font-medium">{drop.title}</p>
                <p className="mt-1 text-sm capitalize text-[#5c534c] md:mt-0">
                  {formatWhen(drop.scheduled_for)}
                </p>
                <p className="mt-1 text-sm text-[#9c4a32] md:mt-0">
                  {dropStatusLabel(drop.status as DropStatus)}
                </p>
                <p className="mt-1 text-sm text-[#5c534c] md:mt-0">
                  <span className="md:hidden">Na fila: </span>
                  {row.waiting}
                </p>
                <p className="mt-1 text-sm text-[#5c534c] md:mt-0">
                  <span className="md:hidden">Desistências: </span>
                  {row.withdrawn}
                </p>
                <p className="mt-1 text-sm text-[#5c534c] md:mt-0">
                  <span className="md:hidden">Chamadas: </span>
                  {row.called}
                </p>
              </li>
            );
          })}
        </ul>
      </AdminCard>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl">Vendas encaminhadas</h2>
        {(sales ?? []).length === 0 ? (
          <AdminCard>
            <p className="text-sm text-[#5c534c]">Nenhuma chamada ainda.</p>
          </AdminCard>
        ) : null}
        {(sales ?? []).map((sale) => {
          const person = asOne(sale.participants);
          const piece = asOne(sale.pieces);
          const href =
            person && piece
              ? whatsappHref(person.whatsapp, saleMessage(person.name, piece.name, formatBRL(Number(piece.price))))
              : "";
          return (
            <AdminCard key={sale.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <p className="font-medium">
                  {piece?.name} · {person?.name}
                </p>
                <p className="text-xs capitalize text-[#5c534c]">{formatWhen(sale.called_at)}</p>
              </div>
              {href ? <CallLink entryId={sale.queue_entry_id} href={href} /> : null}
            </AdminCard>
          );
        })}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <AdminCard>
      <p className="text-xs uppercase tracking-[0.14em] text-[#5c534c]">{label}</p>
      <p className="font-serif text-4xl text-[#241c18]">{value}</p>
    </AdminCard>
  );
}

function asOne<T>(value: T | T[] | null) {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

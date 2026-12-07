import { CallLink } from "@/components/call-link";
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
      <div>
        <h1 className="font-serif text-4xl">Relatórios</h1>
        <p className="mt-2 text-[#5c534c]">
          Histórico dos drops, das desistências e das vendas encaminhadas no WhatsApp.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Drops" value={String(drops?.length ?? 0)} />
        <Stat label="Prioridade reduzida" value={String(reduced)} />
        <Stat label="Lista negra" value={String(blocked)} />
      </div>

      <section className="overflow-x-auto rounded-[28px] border border-black/10 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b text-[#5c534c]">
            <tr>
              <th className="px-4 py-3 font-medium">Drop</th>
              <th className="px-4 py-3 font-medium">Quando</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium">Na fila</th>
              <th className="px-4 py-3 font-medium">Desistências</th>
              <th className="px-4 py-3 font-medium">Chamadas</th>
            </tr>
          </thead>
          <tbody>
            {(drops ?? []).map((drop) => {
              const row = counts.get(drop.id) ?? { waiting: 0, withdrawn: 0, called: 0 };
              return (
                <tr key={drop.id} className="border-b border-black/5">
                  <td className="px-4 py-3">{drop.title}</td>
                  <td className="px-4 py-3 capitalize">{formatWhen(drop.scheduled_for)}</td>
                  <td className="px-4 py-3">{drop.status}</td>
                  <td className="px-4 py-3">{row.waiting}</td>
                  <td className="px-4 py-3">{row.withdrawn}</td>
                  <td className="px-4 py-3">{row.called}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl">Vendas encaminhadas</h2>
        {(sales ?? []).length === 0 ? <p className="text-sm text-[#5c534c]">Nenhuma chamada ainda.</p> : null}
        {(sales ?? []).map((sale) => {
          const person = asOne(sale.participants);
          const piece = asOne(sale.pieces);
          const href =
            person && piece
              ? whatsappHref(person.whatsapp, saleMessage(person.name, piece.name, formatBRL(Number(piece.price))))
              : "";
          return (
            <article key={sale.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3">
              <div>
                <p className="font-medium">
                  {piece?.name} · {person?.name}
                </p>
                <p className="text-xs text-[#5c534c] capitalize">{formatWhen(sale.called_at)}</p>
              </div>
              {href ? <CallLink entryId={sale.queue_entry_id} href={href} /> : null}
            </article>
          );
        })}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[24px] border border-black/10 bg-white p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-[#5c534c]">{label}</p>
      <p className="font-serif text-4xl">{value}</p>
    </div>
  );
}

function asOne<T>(value: T | T[] | null) {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

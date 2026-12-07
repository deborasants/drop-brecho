import { CallLink } from "@/components/call-link";
import { getActiveDrop } from "@/lib/drop-data";
import { formatBRL, formatClock } from "@/lib/format";
import { formatWhatsapp } from "@/lib/phone";
import { createServiceClient } from "@/lib/supabase/service";
import { saleMessage, whatsappHref } from "@/lib/whatsapp";

type Entry = {
  id: number;
  piece_id: number;
  participant_id: number;
  display_name: string;
  standing: "normal" | "reduced";
  status: "waiting" | "withdrawn" | "called";
  joined_at: string;
};

export default async function FilaPage() {
  const drop = await getActiveDrop();
  if (!drop) return <p>Nenhum drop.</p>;

  const pieceIds = drop.pieces.map((piece) => piece.id);
  const supabase = createServiceClient();
  const { data: entries } = pieceIds.length
    ? await supabase
        .from("queue_entries")
        .select("id, piece_id, participant_id, display_name, standing, status, joined_at")
        .in("piece_id", pieceIds)
    : { data: [] as Entry[] };

  const rows = (entries ?? []) as Entry[];
  const participantIds = [...new Set(rows.map((row) => row.participant_id))];
  const { data: people } = participantIds.length
    ? await supabase.from("participants").select("id, name, whatsapp").in("id", participantIds)
    : { data: [] };
  const phones = new Map((people ?? []).map((person) => [person.id, person]));

  const { data: sales } = await supabase
    .from("sales")
    .select("piece_id, queue_entry_id")
    .eq("drop_id", drop.id);
  const sold = new Map((sales ?? []).map((sale) => [sale.piece_id, sale.queue_entry_id]));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-4xl">Fila</h1>
        <p className="mt-2 text-[#5c534c]">
          A 1ª da vez abre o WhatsApp com a mensagem pronta. O clique também grava a venda no
          histórico.
        </p>
      </div>
      {drop.pieces.map((piece) => {
        const queue = drop.queue.filter((entry) => entry.pieceId === piece.id);
        const saleEntryId = sold.get(piece.id);
        return (
          <section key={piece.id} className="rounded-[28px] border border-black/10 bg-white p-5">
            <h2 className="font-serif text-2xl">
              {piece.position}. {piece.name}
            </h2>
            <p className="text-sm text-[#5c534c]">
              {formatBRL(piece.price)} · tam. {piece.size}
            </p>
            <ul className="mt-4 space-y-3">
              {queue.length === 0 ? <li className="text-sm text-[#5c534c]">Sem interessadas.</li> : null}
              {queue.map((entry) => {
                const raw = rows.find((row) => row.id === entry.id);
                const person = raw ? phones.get(raw.participant_id) : undefined;
                const first = entry.rank === 1 && entry.status === "waiting";
                const canCall =
                  person &&
                  entry.status !== "withdrawn" &&
                  (saleEntryId === entry.id || (!saleEntryId && first));
                const href = person
                  ? whatsappHref(
                      person.whatsapp,
                      saleMessage(person.name, piece.name, formatBRL(piece.price)),
                    )
                  : "";
                return (
                  <li
                    key={entry.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3 py-3 ${
                      entry.status === "withdrawn" ? "text-[#8a817a]" : ""
                    } ${first ? "border-[#9c4a32]" : "border-black/10"}`}
                  >
                    <div>
                      <p className={entry.status === "withdrawn" ? "line-through" : "font-medium"}>
                        {entry.rank ? `${entry.rank}º` : "—"} {entry.displayName}
                      </p>
                      <p className="text-xs">
                        {formatClock(entry.joinedAt)}
                        {person ? ` · ${formatWhatsapp(person.whatsapp)}` : ""}
                        {entry.status === "withdrawn" ? " · desistiu" : ""}
                        {entry.status === "called" ? " · chamada" : ""}
                      </p>
                    </div>
                    {canCall ? <CallLink entryId={entry.id} href={href} /> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

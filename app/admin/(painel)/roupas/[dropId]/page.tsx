import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminCard } from "@/components/admin-card";
import { AdminPageHeader } from "@/components/admin-page-header";
import { CallLink } from "@/components/call-link";
import { DeleteDropButton } from "@/components/delete-drop-button";
import { DropSettingsForm } from "@/components/drop-settings-form";
import { AddPieceForm, PieceEditor } from "@/components/piece-forms";
import { dropStatusLabel, getDropById } from "@/lib/drop-data";
import { formatBRL, formatClock, formatWhen } from "@/lib/format";
import { formatWhatsapp } from "@/lib/phone";
import { createServiceClient } from "@/lib/supabase/service";
import { saleMessage, whatsappHref } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

type Entry = {
  id: number;
  piece_id: number;
  participant_id: number;
  display_name: string;
  standing: "normal" | "reduced";
  status: "waiting" | "withdrawn" | "called";
  joined_at: string;
};

export default async function DropClothesPage({
  params,
}: {
  params: Promise<{ dropId: string }>;
}) {
  const { dropId: raw } = await params;
  const dropId = Number(raw);
  if (!Number.isFinite(dropId) || dropId <= 0) notFound();

  const drop = await getDropById(dropId);
  if (drop?.status === "ended") redirect(`/admin/fila/${drop.id}`);
  if (!drop) {
    return (
      <div className="space-y-4">
        <Link href="/admin" className="text-sm text-shop-muted underline underline-offset-4">
          ← Drops
        </Link>
        <AdminPageHeader
          title="Drop não encontrado"
          description="Esse drop não existe neste banco ou a consulta falhou. Volte à lista e abra outro."
        />
      </div>
    );
  }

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
      <div className="space-y-2">
        <Link href="/admin" className="text-sm text-shop-muted underline underline-offset-4">
          ← Drops
        </Link>
        <AdminPageHeader
          title={drop.title}
          description={`${dropStatusLabel(drop.status)} · ${formatWhen(drop.scheduledFor)}`}
        />
      </div>

      <DropSettingsForm drop={drop} />

      <DeleteDropButton dropId={drop.id} />

      <AddPieceForm dropId={drop.id} />

      {drop.pieces.length === 0 ? (
        <AdminCard>
          <p className="text-sm text-shop-muted">Nenhuma peça neste drop. Cadastre as roupas acima.</p>
        </AdminCard>
      ) : null}

      {drop.pieces.map((piece) => {
        const queue = drop.queue.filter((entry) => entry.pieceId === piece.id);
        const saleEntryId = sold.get(piece.id);
        const hasWaiting = queue.some((entry) => entry.status === "waiting");

        return (
          <AdminCard key={piece.id} className="space-y-5">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-shop-accent">
                Peça {piece.position}
              </p>
              <h2 className="font-serif text-2xl">{piece.name}</h2>
              <p className="text-sm text-shop-muted">
                {formatBRL(piece.price)} · tam. {piece.size}
              </p>
            </div>

            <PieceEditor dropId={drop.id} piece={piece} />

            <div className="space-y-3 border-t border-black/5 pt-4">
              <h3 className="text-sm font-medium">Fila</h3>
              {!hasWaiting ? (
                <p className="text-sm text-shop-muted">Sem interessadas na fila.</p>
              ) : null}
              <ul className="space-y-3">
                {queue.map((entry) => {
                  const rawEntry = rows.find((row) => row.id === entry.id);
                  const person = rawEntry ? phones.get(rawEntry.participant_id) : undefined;
                  const first = entry.rank === 1 && entry.status === "waiting";
                  const canCall =
                    Boolean(person) &&
                    entry.status === "waiting" &&
                    hasWaiting &&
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
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-shop-paper px-4 py-3"
                    >
                      <div>
                        <p className="font-medium">
                          {entry.rank ? `${entry.rank}º · ` : ""}
                          {entry.displayName}
                          {entry.standing === "reduced" ? " · prioridade reduzida" : ""}
                        </p>
                        <p className="text-xs text-shop-muted">
                          {entry.status} · {formatClock(entry.joinedAt)}
                          {person ? ` · ${formatWhatsapp(person.whatsapp)}` : ""}
                        </p>
                      </div>
                      {canCall && href ? <CallLink entryId={entry.id} href={href} /> : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          </AdminCard>
        );
      })}
    </div>
  );
}

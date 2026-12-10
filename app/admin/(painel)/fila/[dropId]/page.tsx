import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AttendanceCard, MessageTemplateForm } from "@/components/attendance-card";
import { AdminCard } from "@/components/admin-card";
import { AdminPageHeader } from "@/components/admin-page-header";
import { cardIsClosed } from "@/lib/attendance";
import { loadAttendanceBoard } from "@/lib/attendance-data";
import { formatBRL } from "@/lib/format";
import { getDropById } from "@/lib/drop-data";

export const dynamic = "force-dynamic";

export default async function AttendanceQueuePage({
  params,
}: {
  params: Promise<{ dropId: string }>;
}) {
  const { dropId: raw } = await params;
  const dropId = Number(raw);
  if (!Number.isFinite(dropId) || dropId <= 0) notFound();

  const drop = await getDropById(dropId);
  if (!drop) {
    return (
      <div className="space-y-4">
        <Link href="/admin" className="text-sm text-shop-muted underline underline-offset-4">
          ← Drops
        </Link>
        <AdminPageHeader title="Drop não encontrado" description="Volte à lista e abra outro." />
      </div>
    );
  }
  if (drop.status !== "ended") redirect(`/admin/roupas/${drop.id}`);

  const { error, board } = await loadAttendanceBoard(drop.id);
  if (error || !board) {
    return (
      <div className="space-y-4">
        <Link href="/admin" className="text-sm text-shop-muted underline underline-offset-4">
          ← Drops
        </Link>
        <AdminPageHeader
          title="Fila de compras"
          description={error ?? "Não consegui montar a fila."}
        />
      </div>
    );
  }

  const openCards = board.cards.filter((card) => !cardIsClosed(card));
  const closedCards = board.cards.filter(cardIsClosed);
  const counts = [
    ["Concluídas", board.summary.concluded],
    ["Em atendimento", board.summary.inService],
    ["Na fila de espera", board.summary.waiting],
    ["Sem interessadas", board.summary.none],
  ] as const;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/admin" className="text-sm text-shop-muted underline underline-offset-4">
          ← Drops
        </Link>
        <AdminPageHeader
          title="Fila de compras"
          description={board.title}
        />
      </div>

      <AdminCard>
        <p className="text-xs uppercase tracking-[0.14em] text-shop-accent">Pós-drop — resumo dos atendimentos</p>
        <h2 className="mt-2 font-serif text-2xl">Situação das peças</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {counts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-shop-muted">{label}</dt>
              <dd className="font-serif text-4xl text-shop-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </AdminCard>

      {board.unclaimed.length > 0 ? (
        <AdminCard className="space-y-2">
          <h2 className="font-serif text-2xl">Sem interessadas</h2>
          <ul className="space-y-2 text-sm text-shop-muted">
            {board.unclaimed.map((piece) => (
              <li key={piece.id}>
                Peça {piece.position} · {piece.name} · {formatBRL(piece.price)}
              </li>
            ))}
          </ul>
        </AdminCard>
      ) : null}

      {openCards.length === 0 ? (
        <AdminCard>
          <p className="text-sm text-shop-muted">Nenhum atendimento aberto nesta fila.</p>
        </AdminCard>
      ) : (
        openCards.map((card) => <AttendanceCard key={card.id} card={card} serverNow={board.serverNow} />)
      )}

      {closedCards.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-serif text-2xl">Atendimentos encerrados</h2>
          {closedCards.map((card) => (
            <AttendanceCard key={card.id} card={card} serverNow={board.serverNow} />
          ))}
        </section>
      ) : null}

      <AdminCard>
        <h2 className="font-serif text-2xl">Mensagem padrão</h2>
        <div className="mt-4">
          <MessageTemplateForm template={board.template} />
        </div>
      </AdminCard>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminCard } from "@/components/admin-card";
import { AdminPageHeader } from "@/components/admin-page-header";
import { EVENT_LABEL, FULFILLMENT_LABEL, INDICATOR_LABEL } from "@/lib/attendance";
import { loadClientHistory } from "@/lib/attendance-data";
import { formatBRL, formatWhen } from "@/lib/format";
import { formatWhatsapp } from "@/lib/phone";

export const dynamic = "force-dynamic";

export default async function PersonHistoryPage({
  params,
}: {
  params: Promise<{ participantId: string }>;
}) {
  const { participantId: raw } = await params;
  const participantId = Number(raw);
  if (!Number.isFinite(participantId) || participantId <= 0) notFound();

  const history = await loadClientHistory(participantId);
  if (!history) notFound();

  const numbers = [
    ["Drops", history.stats.drops],
    ["Peças compradas", history.stats.piecesBought],
    ["Não respondeu no prazo", history.stats.noResponse],
    ["Desistências", history.stats.withdrew],
  ] as const;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/admin/pessoas" className="text-sm text-shop-muted underline underline-offset-4">
          ← Desistentes
        </Link>
        <AdminPageHeader title={history.name} description={formatWhatsapp(history.whatsapp)} />
      </div>

      <AdminCard>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {numbers.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-shop-muted">{label}</dt>
              <dd className="font-serif text-4xl text-shop-ink">{value}</dd>
            </div>
          ))}
        </dl>
        {history.indicators.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {history.indicators.map((indicator) => (
              <span key={indicator} className="rounded-full bg-shop-paper px-3 py-1 text-sm text-shop-ink">
                {INDICATOR_LABEL[indicator]}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-shop-muted">Sem indicador automático ainda.</p>
        )}
      </AdminCard>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl">Compras</h2>
        {history.purchases.length === 0 ? (
          <AdminCard>
            <p className="text-sm text-shop-muted">Nenhuma peça comprada.</p>
          </AdminCard>
        ) : (
          history.purchases.map((purchase) => (
            <AdminCard key={purchase.pieceId}>
              <p className="font-medium text-shop-ink">{purchase.name}</p>
              <p className="text-sm text-shop-muted">
                {purchase.dropTitle} · {formatBRL(purchase.price)}
                {purchase.fulfillment ? ` · ${FULFILLMENT_LABEL[purchase.fulfillment]}` : ""}
              </p>
            </AdminCard>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl">Histórico</h2>
        {history.events.length === 0 ? (
          <AdminCard>
            <p className="text-sm text-shop-muted">Nenhum prazo excedido ou desistência.</p>
          </AdminCard>
        ) : (
          history.events.map((event) => (
            <AdminCard key={event.id}>
              <p className="font-medium text-shop-ink">{EVENT_LABEL[event.kind]}</p>
              <p className="text-sm text-shop-muted">
                {event.dropTitle} · {formatWhen(event.createdAt)}
              </p>
            </AdminCard>
          ))
        )}
      </section>
    </div>
  );
}

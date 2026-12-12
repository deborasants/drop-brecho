import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminCard } from "@/components/admin-card";
import { AdminPageHeader } from "@/components/admin-page-header";
import { DropSettingsForm } from "@/components/drop-settings-form";
import { AddPieceForm, PieceCard } from "@/components/piece-forms";
import { dropStatusLabel, getDropById } from "@/lib/drop-data";
import { formatWhen } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DropClothesPage({
  params,
}: {
  params: Promise<{ dropId: string }>;
}) {
  const { dropId: raw } = await params;
  const dropId = Number(raw);
  if (!Number.isFinite(dropId) || dropId <= 0) notFound();

  const drop = await getDropById(dropId, null, false);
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

      <AddPieceForm dropId={drop.id} />

      {drop.pieces.length === 0 ? (
        <AdminCard>
          <p className="text-sm text-shop-muted">Nenhuma peça neste drop. Cadastre as roupas acima.</p>
        </AdminCard>
      ) : (
        <ul className="space-y-3">
          {drop.pieces.map((piece) => (
            <li key={piece.id}>
              <PieceCard dropId={drop.id} piece={piece} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import { AdminDropList } from "@/components/admin-drop-list";
import { AdminPageHeader } from "@/components/admin-page-header";
import { CreateFirstDropForm } from "@/components/create-first-drop-form";
import { DropSettingsForm } from "@/components/drop-settings-form";
import {
  dropStatusLabel,
  getDropById,
  listDrops,
  pickDefaultDropId,
} from "@/lib/drop-data";
import { formatWhen } from "@/lib/format";

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ dropId?: string }>;
}) {
  const params = await searchParams;
  const drops = await listDrops();
  const requested = Number(params.dropId);
  const selectedId =
    Number.isFinite(requested) && requested > 0 && drops.some((drop) => drop.id === requested)
      ? requested
      : pickDefaultDropId(drops);
  const drop = selectedId ? await getDropById(selectedId) : null;

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Drop"
        description="Lista dos drops, edição do próximo e liberação dos preparativos."
      />

      <section className="space-y-3">
        <h2 className="text-xs uppercase tracking-[0.16em] text-[#9c4a32]">Drops</h2>
        <AdminDropList
          drops={drops}
          selectedId={selectedId}
          hrefFor={(id) => `/admin?dropId=${id}`}
        />
      </section>

      {drop ? (
        <section className="space-y-3">
          <div>
            <p className="text-sm uppercase tracking-[0.16em] text-[#9c4a32]">
              {dropStatusLabel(drop.status)}
              {drop.status === "live" && drop.phase === "waiting" ? " · Preparativos" : ""}
            </p>
            <h2 className="font-serif text-3xl">{drop.title}</h2>
            <p className="mt-1 capitalize text-[#5c534c]">{formatWhen(drop.scheduledFor)}</p>
          </div>
          <DropSettingsForm drop={drop} />
        </section>
      ) : (
        <CreateFirstDropForm />
      )}
    </div>
  );
}

import { AdminDropList } from "@/components/admin-drop-list";
import { AdminPageHeader } from "@/components/admin-page-header";
import { listDrops } from "@/lib/drop-data";

export default async function FilaPage() {
  const drops = await listDrops();

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Fila"
        description="Escolha um drop para cadastrar as roupas e administrar as filas."
      />
      <AdminDropList drops={drops} hrefFor={(id) => `/admin/fila/${id}`} />
    </div>
  );
}

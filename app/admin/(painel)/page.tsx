import { AdminDropList } from "@/components/admin-drop-list";
import { AdminPageHeader } from "@/components/admin-page-header";
import { listDrops } from "@/lib/drop-data";
import Link from "next/link";

export default async function AdminHome() {
  const drops = await listDrops();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <AdminPageHeader title="Drops" description="Crie um drop e abra as roupas de cada um." />
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/novo"
            className="inline-flex h-11 items-center rounded-full bg-shop-accent px-5 text-white"
          >
            Criar drop
          </Link>
          <Link
            href="/admin/pessoas"
            className="inline-flex h-11 items-center rounded-full border border-black/10 px-5"
          >
            Desistentes
          </Link>
        </div>
      </div>

      <AdminDropList drops={drops} hrefFor={(id) => `/admin/roupas/${id}`} />
    </div>
  );
}

import { AdminNav } from "@/components/admin-nav";
import { requireAdmin } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-screen">
      <AdminNav />
      <div className="mx-auto max-w-5xl px-5 py-8">{children}</div>
    </div>
  );
}

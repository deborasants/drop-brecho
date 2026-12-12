import { AdminNav } from "@/components/admin-nav";
import { requireAdmin } from "@/app/actions";
import { getShop } from "@/lib/shop";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const [, shop] = await Promise.all([requireAdmin(), getShop()]);
  return (
    <div className="min-h-screen">
      <AdminNav logoUrl={shop.logoUrl} />
      <div className="mx-auto max-w-5xl px-5 py-8">{children}</div>
    </div>
  );
}

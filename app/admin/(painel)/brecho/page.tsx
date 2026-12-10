import Link from "next/link";
import { AdminPageHeader } from "@/components/admin-page-header";
import { ShopForm } from "@/components/shop-form";
import { getShop } from "@/lib/shop";

export const dynamic = "force-dynamic";

export default async function BrechoPage() {
  const shop = await getShop();

  return (
    <div className="space-y-6">
      <Link href="/admin" className="text-sm text-shop-muted underline underline-offset-4">
        ← Drops
      </Link>
      <AdminPageHeader
        title="Editar brechó"
        description="A logo e as cores aparecem na loja e na sala."
      />
      <ShopForm shop={shop} />
    </div>
  );
}

import Link from "next/link";
import { AdminLoginForm } from "@/components/admin-login-form";
import { ShopLogo } from "@/components/shop-logo";
import { getShop } from "@/lib/shop";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const params = await searchParams;
  const error = typeof params.erro === "string" ? params.erro.slice(0, 180) : undefined;
  const shop = await getShop();

  return (
    <main className="fixed inset-0 flex items-center justify-center overflow-hidden px-5">
      <div className="w-full max-w-md">
      <Link href="/" className="inline-block">
        <ShopLogo src={shop.logoUrl} className="h-28 w-auto max-w-[16rem] object-contain" />
      </Link>
      <h1 className="mt-8 font-serif text-5xl">Área da loja</h1>
      <p className="mt-3 text-shop-muted">Entre com o e-mail e a senha da loja.</p>
      <div className="mt-8">
        <AdminLoginForm error={error} />
      </div>
      </div>
    </main>
  );
}

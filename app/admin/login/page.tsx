import Link from "next/link";
import { AdminLoginForm } from "@/components/admin-login-form";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const params = await searchParams;
  const error = typeof params.erro === "string" ? params.erro.slice(0, 180) : undefined;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5">
      <Link href="/" className="text-sm uppercase tracking-[0.18em]">
        Drop Brechó
      </Link>
      <h1 className="mt-3 font-serif text-5xl">Área da loja</h1>
      <p className="mt-3 text-shop-muted">
        Acesso local de demonstração: admin@dropbrecho.local / brecho-local
      </p>
      <div className="mt-8">
        <AdminLoginForm error={error} />
      </div>
    </main>
  );
}

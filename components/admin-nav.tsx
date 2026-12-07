import Link from "next/link";
import { signOutAdmin } from "@/app/actions";

const links = [
  { href: "/admin", label: "Drop" },
  { href: "/admin/fila", label: "Fila" },
  { href: "/admin/pessoas", label: "Pessoas" },
  { href: "/admin/relatorios", label: "Relatórios" },
];

export function AdminNav() {
  return (
    <header className="border-b border-black/10">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-5 py-4">
        <Link href="/admin" className="font-serif text-2xl">
          Loja
        </Link>
        <nav className="flex flex-wrap gap-3 text-sm">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="underline-offset-4 hover:underline">
              {link.label}
            </Link>
          ))}
          <Link href="/" className="text-[#5c534c]">
            Ver sala
          </Link>
        </nav>
        <form action={signOutAdmin} className="ml-auto">
          <button type="submit" className="text-sm underline">
            Sair
          </button>
        </form>
      </div>
    </header>
  );
}

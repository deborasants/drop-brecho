"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAdmin } from "@/app/actions";

const links = [
  { href: "/admin", label: "Drop" },
  { href: "/admin/fila", label: "Fila" },
  { href: "/admin/pessoas", label: "Pessoas" },
  { href: "/admin/relatorios", label: "Relatórios" },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <header className="border-b border-black/10">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-5 py-4">
        <Link href="/admin" className="font-serif text-2xl text-[#241c18]">
          Loja
        </Link>
        <nav className="flex flex-wrap gap-3 text-sm">
          {links.map((link) => {
            const active =
              link.href === "/admin"
                ? pathname === "/admin"
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={
                  active
                    ? "font-medium text-[#241c18] underline underline-offset-4"
                    : "text-[#5c534c] underline-offset-4 hover:underline"
                }
              >
                {link.label}
              </Link>
            );
          })}
          <Link href="/" className="text-[#5c534c]">
            Ver sala
          </Link>
        </nav>
        <form action={signOutAdmin} className="ml-auto">
          <button type="submit" className="text-sm text-[#5c534c] underline">
            Sair
          </button>
        </form>
      </div>
    </header>
  );
}

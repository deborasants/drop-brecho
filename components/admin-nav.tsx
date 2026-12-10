"use client";

import Link from "next/link";
import { Settings } from "lucide-react";
import { signOutAdmin } from "@/app/actions";
import { ShopLogo } from "@/components/shop-logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function AdminNav({ logoUrl }: { logoUrl: string | null }) {
  return (
    <header className="border-b border-black/10">
      <div className="mx-auto flex max-w-5xl items-center gap-4 px-5 py-4">
        <Link href="/admin" className="flex min-w-0 items-center gap-3 font-serif text-2xl text-shop-ink">
          <ShopLogo src={logoUrl} className="h-9 w-auto max-w-[7rem] object-contain" />
          Loja
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Ações"
            className="ml-auto inline-flex size-10 items-center justify-center rounded-full border border-black/10 text-shop-ink outline-none"
          >
            <Settings className="size-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44 rounded-2xl border-black/10 bg-white p-1 text-shop-ink">
            <DropdownMenuItem asChild className="rounded-xl px-3 py-2 focus:bg-shop-paper">
              <Link href="/admin/brecho">Editar brechó</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="rounded-xl px-3 py-2 focus:bg-shop-paper">
              <Link href="/">Ir para menu</Link>
            </DropdownMenuItem>
            <form action={signOutAdmin}>
              <button
                type="submit"
                className="flex w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-shop-paper"
              >
                Logout
              </button>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

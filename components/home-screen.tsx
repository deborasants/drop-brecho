"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { EnterForm } from "@/components/enter-form";
import { ShopLogo } from "@/components/shop-logo";
import type { DropStatus } from "@/lib/drop-data";
import { isEntryOpen } from "@/lib/entry-window";
import { formatWhen } from "@/lib/format";

type HomeDrop = {
  title: string;
  scheduledFor: string;
  startsAt: string;
  status: DropStatus;
  whatsappGroupUrl: string;
};

export function HomeScreen({
  drop,
  participantId,
  logoUrl,
}: {
  drop: HomeDrop | null;
  participantId: number | null;
  logoUrl: string | null;
}) {
  const router = useRouter();
  const open = drop ? isEntryOpen(drop) : false;

  useEffect(() => {
    if (open && participantId) {
      router.replace("/sala");
    }
  }, [open, participantId, router]);

  if (open && participantId) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-lg items-center justify-center px-5 py-8 text-shop-ink">
        <p className="text-shop-muted">Abrindo a sala…</p>
      </main>
    );
  }

  if (open) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-5 py-8 text-shop-ink">
        <ShopLogo src={logoUrl} className="mb-8 h-24 w-auto max-w-[16rem] object-contain" />
        <p className="text-xs uppercase tracking-[0.16em] text-shop-accent">Venda ao vivo</p>
        <h1 className="mt-3 font-serif text-5xl">Sua entrada</h1>
        <p className="mt-3 text-shop-muted">
          Sem senha. O nome aparece na fila e o WhatsApp só é usado pela loja para fechar a venda.
        </p>
        <div className="mt-8">
          <EnterForm />
        </div>
        <Link href="/admin" className="mt-6 block text-center text-sm text-shop-muted underline">
          Área da loja
        </Link>
      </main>
    );
  }

  return (
    <main className="fixed inset-0 flex flex-col overflow-hidden px-5 py-8">
      <div className="flex justify-center">
        <ShopLogo src={logoUrl} className="h-28 w-auto max-w-[16rem] object-contain" />
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="w-full max-w-lg text-shop-ink">
          <section className="rounded-[28px] border border-black/10 bg-white p-5 shadow-sm">
          <p className="text-xs uppercase tracking-[0.16em] text-shop-accent">Próximo drop</p>
          <h2 className="mt-2 font-serif text-3xl capitalize">
            {drop ? formatWhen(drop.scheduledFor) : "Data a definir"}
          </h2>
          <p className="mt-2 text-shop-muted">{drop?.title}</p>
          {drop?.whatsappGroupUrl ? (
            <a
              href={drop.whatsappGroupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-shop-ink px-5 text-sm text-white"
            >
              Grupo do WhatsApp
            </a>
          ) : null}
          </section>

          <Link href="/admin" className="mt-6 block text-center text-sm text-shop-muted underline">
            Área da loja
          </Link>
        </div>
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { EnterForm } from "@/components/enter-form";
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
}: {
  drop: HomeDrop | null;
  participantId: number | null;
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
      <main className="mx-auto flex min-h-screen w-full max-w-lg items-center justify-center px-5 py-8 text-[#241c18]">
        <p className="text-[#5c534c]">Abrindo a sala…</p>
      </main>
    );
  }

  if (open) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-5 py-8 text-[#241c18]">
        <p className="text-xs uppercase tracking-[0.16em] text-[#9c4a32]">Venda ao vivo</p>
        <h1 className="mt-3 font-serif text-5xl">Sua entrada</h1>
        <p className="mt-3 text-[#5c534c]">
          Sem senha. O nome aparece na fila e o WhatsApp só é usado pela loja para fechar a venda.
        </p>
        <div className="mt-8">
          <EnterForm />
        </div>
        <Link href="/admin" className="mt-6 block text-center text-sm text-[#5c534c] underline">
          Área da loja
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-5 py-8 text-[#241c18]">
      <section className="rounded-[28px] border border-black/10 bg-white p-5 shadow-sm">
        <p className="text-xs uppercase tracking-[0.16em] text-[#9c4a32]">Próximo drop</p>
        <h2 className="mt-2 font-serif text-3xl capitalize">
          {drop ? formatWhen(drop.scheduledFor) : "Data a definir"}
        </h2>
        <p className="mt-2 text-[#5c534c]">{drop?.title}</p>
        {drop ? (
          <a
            href={drop.whatsappGroupUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex text-sm underline underline-offset-4"
          >
            Entrar no grupo do WhatsApp
          </a>
        ) : null}
      </section>

      <Link href="/admin" className="mt-6 block text-center text-sm text-[#5c534c] underline">
        Área da loja
      </Link>
    </main>
  );
}

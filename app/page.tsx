import Link from "next/link";
import { LojaShell } from "@/components/loja-shell";
import { getActiveDrop } from "@/lib/drop-data";
import { formatWhen } from "@/lib/format";
import { readParticipantId } from "@/lib/session";
import { hasEnvVars } from "@/lib/utils";

export default async function Home() {
  if (!hasEnvVars) {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <h1 className="font-serif text-5xl">Drop Brechó</h1>
        <p className="mt-4 text-[#5c534c]">
          O Supabase local ainda não está no <code>.env.local</code>. Assim que o Docker terminar, a
          sala abre aqui.
        </p>
      </main>
    );
  }

  const drop = await getActiveDrop();
  const participantId = await readParticipantId();

  return (
    <LojaShell dropId={drop?.id}>
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-between px-5 py-8">
        <header>
          <p className="text-sm uppercase tracking-[0.22em] text-[#9c4a32]">Venda ao vivo</p>
          <h1 className="mt-3 font-serif text-6xl leading-none">Drop Brechó</h1>
          <p className="mt-4 text-lg text-[#5c534c]">
            As peças passam na sala. Você entra com o nome e o WhatsApp, espera a leitura e manda a
            palavra-chave para a fila.
          </p>
        </header>

        <section className="my-10 rounded-[28px] border border-black/10 bg-white p-5">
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

        <div className="space-y-3">
          <Link
            href={participantId ? "/sala" : "/entrar"}
            className="flex h-12 items-center justify-center rounded-full bg-[#9c4a32] font-medium text-white"
          >
            {participantId ? "Voltar para a sala" : "Entrar com nome e WhatsApp"}
          </Link>
          <Link href="/admin" className="block text-center text-sm text-[#5c534c] underline">
            Área da loja
          </Link>
        </div>
      </main>
    </LojaShell>
  );
}

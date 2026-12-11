import Link from "next/link";
import { EnterForm } from "@/components/enter-form";
import { LojaShell } from "@/components/loja-shell";
import { getActiveDrop } from "@/lib/drop-data";
import { hasEnvVars } from "@/lib/utils";

export default async function EntrarPage() {
  const drop = hasEnvVars ? await getActiveDrop() : null;

  return (
    <LojaShell dropId={drop?.id}>
      <main className="mx-auto w-full max-w-lg px-5 py-8">
        <Link href="/" className="text-sm uppercase tracking-[0.18em]">
          Drop Brechó
        </Link>
        <h1 className="mt-4 font-serif text-5xl">Sua entrada</h1>
        <p className="mt-3 text-shop-muted">
          Sem senha. O nome aparece na fila e o WhatsApp só é usado pela loja para fechar a venda.
        </p>
        <div className="mt-8">
          <EnterForm />
        </div>
      </main>
    </LojaShell>
  );
}

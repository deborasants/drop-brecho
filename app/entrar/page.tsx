import { EnterForm } from "@/components/enter-form";
import { LojaShell } from "@/components/loja-shell";
import { ShopLogo } from "@/components/shop-logo";
import { getActiveDrop } from "@/lib/drop-data";
import { getShop } from "@/lib/shop";
import { hasEnvVars } from "@/lib/utils";

export default async function EntrarPage() {
  const [drop, shop] = hasEnvVars
    ? await Promise.all([getActiveDrop(), getShop()])
    : [null, null];

  return (
    <LojaShell dropId={drop?.id}>
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-5 py-8">
        <div className="flex justify-center">
          <ShopLogo src={shop?.logoUrl ?? null} className="h-32 w-auto max-w-[16rem] object-contain" />
        </div>
        <div className="mt-8">
          <h1 className="font-serif text-5xl">Sua entrada</h1>
          <p className="mt-3 text-shop-muted">
            Sem senha. O nome aparece na fila e o WhatsApp só é usado pela loja para fechar a venda.
          </p>
          <div className="mt-8">
            <EnterForm />
          </div>
        </div>
      </main>
    </LojaShell>
  );
}

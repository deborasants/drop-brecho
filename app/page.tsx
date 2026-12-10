import { redirect } from "next/navigation";
import { HomeScreen } from "@/components/home-screen";
import { LojaShell } from "@/components/loja-shell";
import { getActiveDrop } from "@/lib/drop-data";
import { getShop } from "@/lib/shop";
import { isEntryOpen } from "@/lib/entry-window";
import { readParticipantId } from "@/lib/session";
import { hasEnvVars } from "@/lib/utils";

export default async function Home() {
  if (!hasEnvVars) {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <h1 className="font-serif text-5xl">Drop Brechó</h1>
        <p className="mt-4 text-shop-muted">
          O Supabase local ainda não está no <code>.env.local</code>. Assim que o Docker terminar, a
          sala abre aqui.
        </p>
      </main>
    );
  }

  const [drop, shop] = await Promise.all([getActiveDrop(), getShop()]);
  const participantId = await readParticipantId();
  const entryOpen = drop ? isEntryOpen(drop) : false;

  if (entryOpen && participantId) {
    redirect("/sala");
  }

  return (
    <LojaShell dropId={drop?.id}>
      <HomeScreen
        drop={
          drop
            ? {
                title: drop.title,
                scheduledFor: drop.scheduledFor,
                startsAt: drop.startsAt,
                status: drop.status,
                whatsappGroupUrl: drop.whatsappGroupUrl,
              }
            : null
        }
        participantId={participantId}
        logoUrl={shop.logoUrl}
      />
    </LojaShell>
  );
}

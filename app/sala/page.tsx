import { redirect } from "next/navigation";
import { LojaShell } from "@/components/loja-shell";
import { Room } from "@/components/room";
import { concealKeywords, getActiveDrop, getParticipant, getServerNow } from "@/lib/drop-data";
import { readParticipantId } from "@/lib/session";
import { getShop } from "@/lib/shop";
import { hasEnvVars } from "@/lib/utils";

export default async function SalaPage() {
  if (!hasEnvVars) redirect("/");
  const participantId = await readParticipantId();
  if (!participantId) redirect("/entrar");

  const [drop, me, shop, serverNow] = await Promise.all([
    getActiveDrop(participantId),
    getParticipant(participantId),
    getShop(),
    getServerNow(),
  ]);

  if (!drop || !me) redirect("/entrar");

  if (me.standing === "blocked") {
    return (
      <LojaShell dropId={drop.id}>
        <main className="mx-auto max-w-lg px-5 py-16">
          <h1 className="font-serif text-4xl">Lista negra</h1>
          <p className="mt-3 text-shop-muted">
            Este WhatsApp não participa da disputa. Fale com a loja se isso for um engano.
          </p>
        </main>
      </LojaShell>
    );
  }

  const roomDrop = concealKeywords(drop);

  return (
    <LojaShell dropId={drop.id}>
      <Room drop={roomDrop} me={me} logoUrl={shop.logoUrl} serverNow={serverNow} />
    </LojaShell>
  );
}

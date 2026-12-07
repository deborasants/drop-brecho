import { DropSettingsForm } from "@/components/drop-settings-form";
import { getActiveDrop } from "@/lib/drop-data";
import { formatWhen } from "@/lib/format";

export default async function AdminHome() {
  const drop = await getActiveDrop();
  if (!drop) {
    return <p>Nenhum drop no banco.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-[0.16em] text-[#9c4a32]">
          {drop.status === "live" ? "Ao vivo" : drop.status === "ended" ? "Encerrado" : "Agendado"}
        </p>
        <h1 className="font-serif text-4xl">{drop.title}</h1>
        <p className="mt-2 capitalize text-[#5c534c]">{formatWhen(drop.startsAt)}</p>
      </div>
      <DropSettingsForm drop={drop} />
      <p className="text-sm text-[#5c534c]">
        A palavra-chave substitui o botão Quero. Quem acerta durante a disputa entra na fila. A venda
        fecha por um link do WhatsApp, sem API.
      </p>
    </div>
  );
}

import { StandingButtons } from "@/components/standing-buttons";
import type { Standing } from "@/lib/drop-data";
import { formatWhatsapp } from "@/lib/phone";
import { createServiceClient } from "@/lib/supabase/service";

export default async function PessoasPage() {
  const { data } = await createServiceClient()
    .from("participants")
    .select("id, name, whatsapp, standing, created_at")
    .order("created_at", { ascending: false });

  const people = data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl">Pessoas</h1>
        <p className="mt-2 text-[#5c534c]">
          Prioridade reduzida entra atrás da fila normal. Lista negra não consegue disputar.
        </p>
      </div>
      <ul className="space-y-3">
        {people.map((person) => (
          <li key={person.id} className="rounded-[24px] border border-black/10 bg-white p-4">
            <p className="font-medium">{person.name}</p>
            <p className="text-sm text-[#5c534c]">{formatWhatsapp(person.whatsapp)}</p>
            <div className="mt-3">
              <StandingButtons participantId={person.id} standing={person.standing as Standing} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { AdminCard } from "@/components/admin-card";
import { AdminPageHeader } from "@/components/admin-page-header";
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
      <AdminPageHeader
        title="Pessoas"
        description="Prioridade reduzida entra atrás da fila normal. Lista negra não consegue disputar."
      />
      {people.length === 0 ? (
        <AdminCard>
          <p className="text-sm text-[#5c534c]">Ninguém cadastrado ainda.</p>
        </AdminCard>
      ) : (
        <ul className="space-y-3">
          {people.map((person) => (
            <li key={person.id}>
              <AdminCard>
                <p className="font-medium text-[#241c18]">{person.name}</p>
                <p className="text-sm text-[#5c534c]">{formatWhatsapp(person.whatsapp)}</p>
                <div className="mt-3">
                  <StandingButtons participantId={person.id} standing={person.standing as Standing} />
                </div>
              </AdminCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

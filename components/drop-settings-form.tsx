"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createNextDrop, saveDrop, startDrop } from "@/app/actions";
import type { ActiveDrop } from "@/lib/drop-data";

function localInput(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const field =
  "h-11 w-full rounded-2xl border border-black/10 bg-white px-3 outline-none ring-[#9c4a32] focus:ring-2";

export function DropSettingsForm({ drop }: { drop: ActiveDrop }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="grid gap-4 rounded-[24px] border border-black/10 bg-white p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setSaved(false);
        const result = await saveDrop(new FormData(event.currentTarget));
        setPending(false);
        if (result?.error) setError(result.error);
        else {
          setError(null);
          setSaved(true);
          router.refresh();
        }
      }}
    >
      <input type="hidden" name="id" value={drop.id} />
      <label className="space-y-1">
        <span className="text-sm">Título</span>
        <input name="title" defaultValue={drop.title} className={field} />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Palavra-chave no lugar do botão Quero</span>
        <input name="keyword" defaultValue={drop.keyword} className={field} />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Link do grupo de WhatsApp</span>
        <input name="whatsappGroupUrl" defaultValue={drop.whatsappGroupUrl} className={field} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="text-sm">Preparativos (segundos)</span>
          <input
            name="prepSeconds"
            type="number"
            min={30}
            defaultValue={drop.prepSeconds}
            className={field}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Leitura (segundos)</span>
          <input
            name="readSeconds"
            type="number"
            min={5}
            defaultValue={drop.readSeconds}
            className={field}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Disputa (segundos)</span>
          <input
            name="disputeSeconds"
            type="number"
            min={5}
            defaultValue={drop.disputeSeconds}
            className={field}
          />
        </label>
      </div>
      <label className="space-y-1">
        <span className="text-sm">Data do drop</span>
        <input
          name="scheduledFor"
          type="datetime-local"
          defaultValue={localInput(drop.scheduledFor)}
          disabled={drop.status !== "scheduled"}
          className={field}
        />
      </label>
      {error ? <p className="text-sm text-[#9c4a32]">{error}</p> : null}
      {saved ? <p className="text-sm text-[#3d5c45]">Salvo.</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-full bg-[#1f1a17] px-5 text-white disabled:opacity-60"
        >
          Salvar
        </button>
        {drop.status === "scheduled" ? (
          <button
            type="button"
            disabled={pending}
            className="h-11 rounded-full bg-[#9c4a32] px-5 text-white disabled:opacity-60"
            onClick={async () => {
              setPending(true);
              const result = await startDrop(drop.id);
              setPending(false);
              if (result?.error) setError(result.error);
              else router.refresh();
            }}
          >
            Começar drop
          </button>
        ) : null}
        <button
          type="button"
          disabled={pending}
          className="h-11 rounded-full border border-black/10 px-5 disabled:opacity-60"
          onClick={async () => {
            setPending(true);
            try {
              await createNextDrop();
            } catch {
              // redirect throws in next navigation
            }
            setPending(false);
          }}
        >
          Abrir drop da próxima semana
        </button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { createNextDrop, saveDrop } from "@/app/actions";
import type { ActiveDrop } from "@/lib/drop-data";

function localInput(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function DropSettingsForm({ drop }: { drop: ActiveDrop }) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="grid gap-4 rounded-[28px] border border-black/10 bg-white p-5"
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
        }
      }}
    >
      <input type="hidden" name="id" value={drop.id} />
      <label className="space-y-1">
        <span className="text-sm">Título</span>
        <input name="title" defaultValue={drop.title} className="h-11 w-full rounded-2xl border px-3" />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Palavra-chave no lugar do botão Quero</span>
        <input name="keyword" defaultValue={drop.keyword} className="h-11 w-full rounded-2xl border px-3" />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Link do grupo de WhatsApp</span>
        <input
          name="whatsappGroupUrl"
          defaultValue={drop.whatsappGroupUrl}
          className="h-11 w-full rounded-2xl border px-3"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="text-sm">Leitura (segundos)</span>
          <input
            name="readSeconds"
            type="number"
            min={5}
            defaultValue={drop.readSeconds}
            className="h-11 w-full rounded-2xl border px-3"
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Disputa (segundos)</span>
          <input
            name="disputeSeconds"
            type="number"
            min={5}
            defaultValue={drop.disputeSeconds}
            className="h-11 w-full rounded-2xl border px-3"
          />
        </label>
      </div>
      <label className="space-y-1">
        <span className="text-sm">Data do próximo drop</span>
        <input
          name="scheduledFor"
          type="datetime-local"
          defaultValue={localInput(drop.scheduledFor)}
          className="h-11 w-full rounded-2xl border px-3"
        />
      </label>
      {error ? <p className="text-sm text-[#9c4a32]">{error}</p> : null}
      {saved ? <p className="text-sm text-[#3d5c45]">Salvo.</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="h-11 rounded-full bg-[#1f1a17] px-5 text-white">
          Salvar
        </button>
        <button
          type="button"
          className="h-11 rounded-full border px-5"
          onClick={async () => {
            const result = await createNextDrop();
            if (result?.error) setError(result.error);
            else window.location.reload();
          }}
        >
          Abrir drop da próxima semana
        </button>
      </div>
    </form>
  );
}

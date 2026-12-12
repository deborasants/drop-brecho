"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveDrop, startDrop } from "@/app/actions";
import { ClaimModeField } from "@/components/claim-mode-field";
import { BlockCredentialFill } from "@/components/block-credential-fill";
import { DeleteDropButton } from "@/components/delete-drop-button";
import type { ActiveDrop } from "@/lib/drop-data";

function localInput(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const field =
  "h-11 w-full rounded-2xl border border-black/10 bg-white px-3 outline-none ring-shop-accent focus:ring-2";

export function DropSettingsForm({ drop }: { drop: ActiveDrop }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <form
      autoComplete="off"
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
      <BlockCredentialFill />
      <input type="hidden" name="id" value={drop.id} />
      <label className="space-y-1">
        <span className="text-sm">Título</span>
        <input name="title" autoComplete="off" defaultValue={drop.title} className={field} />
      </label>
      <ClaimModeField key={`${drop.id}-${drop.claimMode}`} defaultValue={drop.claimMode} />
      <label className="space-y-1">
        <span className="text-sm">
          Link do grupo de WhatsApp <span className="text-shop-muted">(opcional)</span>
        </span>
        <input
          name="whatsappGroupUrl"
          autoComplete="off"
          defaultValue={drop.whatsappGroupUrl}
          placeholder="https://chat.whatsapp.com/..."
          className={field}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="text-sm">Contagem regressiva (minutos)</span>
          <input
            name="prepMinutes"
            type="number"
            min={1}
            step={1}
            defaultValue={Math.max(1, Math.round(drop.prepSeconds / 60))}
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
      {error ? <p className="text-sm text-shop-accent">{error}</p> : null}
      {saved ? <p className="text-sm text-[#3d5c45]">Salvo.</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-full bg-shop-ink px-5 text-white disabled:opacity-60"
        >
          Salvar
        </button>
        <DeleteDropButton dropId={drop.id} />
        {drop.status === "scheduled" ? (
          <button
            type="button"
            disabled={pending}
            className="h-11 rounded-full bg-shop-accent px-5 text-white disabled:opacity-60"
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
      </div>
    </form>
  );
}

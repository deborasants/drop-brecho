"use client";

import { useState } from "react";
import { createDrop } from "@/app/actions";
import { AdminCard } from "@/components/admin-card";
import { BlockCredentialFill } from "@/components/block-credential-fill";
import { ClaimModeField } from "@/components/claim-mode-field";

const field =
  "h-11 w-full rounded-2xl border border-black/10 bg-white px-3 outline-none ring-shop-accent focus:ring-2";

export function CreateDropForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <AdminCard>
      <form
        autoComplete="off"
        className="grid gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          setError(null);
          try {
            const result = await createDrop(new FormData(event.currentTarget));
            if (result?.error) setError(result.error);
          } catch {
            // redirect
          }
          setPending(false);
        }}
      >
        <BlockCredentialFill />
        <label className="space-y-1">
          <span className="text-sm">Título</span>
          <input name="title" required autoComplete="off" className={field} placeholder="Drop de sábado" />
        </label>
        <ClaimModeField defaultValue="button" />
        <label className="space-y-1">
          <span className="text-sm">
            Link do grupo de WhatsApp <span className="text-shop-muted">(opcional)</span>
          </span>
          <input
            name="whatsappGroupUrl"
            autoComplete="off"
            placeholder="https://chat.whatsapp.com/..."
            className={field}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1">
            <span className="text-sm">Contagem regressiva (minutos)</span>
            <input name="prepMinutes" type="number" min={1} step={1} defaultValue={5} className={field} />
          </label>
          <label className="space-y-1">
            <span className="text-sm">Leitura (segundos)</span>
            <input name="readSeconds" type="number" min={5} defaultValue={30} className={field} />
          </label>
          <label className="space-y-1">
            <span className="text-sm">Disputa (segundos)</span>
            <input name="disputeSeconds" type="number" min={5} defaultValue={30} className={field} />
          </label>
        </div>
        <label className="space-y-1">
          <span className="text-sm">Data do drop</span>
          <input name="scheduledFor" type="datetime-local" required className={field} />
        </label>
        {error ? <p className="text-sm text-shop-accent">{error}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-full bg-shop-accent px-5 text-white disabled:opacity-60"
        >
          {pending ? "Criando…" : "Criar drop"}
        </button>
      </form>
    </AdminCard>
  );
}

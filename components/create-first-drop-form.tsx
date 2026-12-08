"use client";

import { useState } from "react";
import { createFirstDrop } from "@/app/actions";
import { AdminCard } from "@/components/admin-card";

const field =
  "h-11 w-full rounded-2xl border border-black/10 bg-white px-3 outline-none ring-[#9c4a32] focus:ring-2";

export function CreateFirstDropForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <AdminCard>
      <form
        className="grid gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          try {
            await createFirstDrop(new FormData(event.currentTarget));
          } catch {
            // redirect
          }
          setPending(false);
        }}
      >
        <p className="text-sm text-[#5c534c]">Crie o primeiro drop para começar.</p>
        <label className="space-y-1">
          <span className="text-sm">Título</span>
          <input name="title" defaultValue="Drop de sábado" className={field} />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Palavra-chave</span>
          <input name="keyword" defaultValue="quero" className={field} />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Link do WhatsApp</span>
          <input name="whatsappGroupUrl" placeholder="https://chat.whatsapp.com/..." className={field} />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Data</span>
          <input name="scheduledFor" type="datetime-local" className={field} />
        </label>
        {error ? <p className="text-sm text-[#9c4a32]">{error}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-full bg-[#9c4a32] px-5 text-white disabled:opacity-60"
        >
          Criar drop
        </button>
      </form>
    </AdminCard>
  );
}

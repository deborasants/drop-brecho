"use client";

import { useState } from "react";
import { enterDrop } from "@/app/actions";
import { BlockCredentialFill } from "@/components/block-credential-fill";

export function EnterForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      autoComplete="off"
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const result = await enterDrop(new FormData(event.currentTarget));
        if (result?.error) {
          setError(result.error);
          setPending(false);
        }
      }}
    >
      <BlockCredentialFill />
      <label className="block space-y-1">
        <span className="text-sm">Nome</span>
        <input
          name="name"
          required
          minLength={2}
          autoComplete="name"
          className="h-12 w-full rounded-2xl border border-black/10 bg-white px-4 outline-none ring-shop-accent focus:ring-2"
          placeholder="Como te chamamos"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm">WhatsApp</span>
        <input
          name="whatsapp"
          required
          inputMode="tel"
          autoComplete="tel"
          className="h-12 w-full rounded-2xl border border-black/10 bg-white px-4 outline-none ring-shop-accent focus:ring-2"
          placeholder="11 99999-0000"
        />
      </label>
      {error ? <p className="text-sm text-shop-accent">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-full bg-shop-accent font-medium text-white disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar na sala"}
      </button>
    </form>
  );
}

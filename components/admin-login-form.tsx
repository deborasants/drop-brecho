"use client";

import { useFormStatus } from "react-dom";
import { signInAdmin } from "@/app/actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-12 w-full rounded-full bg-shop-ink text-white disabled:opacity-60"
    >
      {pending ? "Entrando…" : "Entrar"}
    </button>
  );
}

export function AdminLoginForm({ error }: { error?: string }) {
  return (
    <form className="space-y-4" action={signInAdmin}>
      <label className="block space-y-1">
        <span className="text-sm">E-mail</span>
        <input
          name="email"
          type="email"
          required
          defaultValue="admin@dropbrecho.local"
          className="h-12 w-full rounded-2xl border border-black/10 bg-white px-4"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm">Senha</span>
        <input
          name="password"
          type="password"
          required
          defaultValue="brecho-local"
          className="h-12 w-full rounded-2xl border border-black/10 bg-white px-4"
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-shop-accent">
          {error}
        </p>
      ) : null}
      <SubmitButton />
    </form>
  );
}

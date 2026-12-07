"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function AdminLoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const form = new FormData(event.currentTarget);
        const supabase = createClient();
        const { error: signError } = await supabase.auth.signInWithPassword({
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
        });
        setPending(false);
        if (signError) {
          setError("E-mail ou senha não conferem.");
          return;
        }
        router.push("/admin");
        router.refresh();
      }}
    >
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
      {error ? <p className="text-sm text-[#9c4a32]">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-full bg-[#1f1a17] text-white disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

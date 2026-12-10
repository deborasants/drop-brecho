"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function loginFailureMessage(status: number | null) {
  if (status === 400 || status === 401) return "E-mail ou senha não conferem.";
  if (status && status !== 200) return `Não foi possível entrar (status ${status}).`;
  return "Não foi possível entrar. Tente de novo.";
}

function statusOf(error: unknown) {
  if (typeof error === "object" && error && "status" in error && typeof error.status === "number") {
    return error.status;
  }
  return null;
}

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
        let authStatus: number | null = null;
        const nativeFetch = window.fetch.bind(window);
        const supabase = createClient({
          fetch: async (input, init) => {
            const response = await nativeFetch(input, init);
            const url =
              typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
            if (url.includes("/auth/v1/token")) authStatus = response.status;
            return response;
          },
        });
        try {
          const { data, error: signError } = await supabase.auth.signInWithPassword({
            email: String(form.get("email") ?? ""),
            password: String(form.get("password") ?? ""),
          });
          if (authStatus !== null && authStatus !== 200) {
            setError(loginFailureMessage(authStatus));
            return;
          }
          if (signError || !data.session) {
            setError(loginFailureMessage(authStatus ?? statusOf(signError)));
            return;
          }
          router.push("/admin");
          router.refresh();
        } catch (signError) {
          setError(loginFailureMessage(authStatus ?? statusOf(signError)));
        } finally {
          setPending(false);
        }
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
      {error ? (
        <p role="alert" className="text-sm text-shop-accent">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-full bg-shop-ink text-white disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

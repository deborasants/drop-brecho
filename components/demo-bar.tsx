"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { goLive, releaseCountdown, resetDrop } from "@/app/actions";

export function DemoBar({ dropId }: { dropId: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: (id: number) => Promise<{ error: string | null }>) {
    setError(null);
    startTransition(async () => {
      const result = await action(dropId);
      if (result?.error) setError(result.error);
      router.refresh();
    });
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-shop-ink text-shop-paper">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 px-3 py-2 text-sm">
        <span className="mr-1 font-medium tracking-wide">Demo</span>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(releaseCountdown)}
          className="rounded-full bg-white/10 px-3 py-1 hover:bg-white/20 disabled:opacity-50"
        >
          Liberar countdown
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(goLive)}
          className="rounded-full bg-shop-accent px-3 py-1 hover:brightness-110 disabled:opacity-50"
        >
          Ir ao Drop
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(resetDrop)}
          className="rounded-full bg-white/10 px-3 py-1 hover:bg-white/20 disabled:opacity-50"
        >
          Reset
        </button>
        <a href="?demo=0" className="ml-auto underline underline-offset-2 opacity-80">
          Esconder
        </a>
        {error ? <p className="w-full text-xs text-[#f0c2b4]">{error}</p> : null}
      </div>
    </div>
  );
}

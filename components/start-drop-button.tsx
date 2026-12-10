"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { startDrop } from "@/app/actions";

export function StartDropButton({ dropId }: { dropId: number }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-shop-accent px-4 text-sm text-white disabled:opacity-60"
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await startDrop(dropId);
          setPending(false);
          if (result?.error) setError(result.error);
          else router.refresh();
        }}
      >
        {pending ? "Iniciando…" : "Iniciar"}
      </button>
      {error ? <p className="text-xs text-shop-accent">{error}</p> : null}
    </div>
  );
}

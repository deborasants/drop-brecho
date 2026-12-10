"use client";

import { useState } from "react";
import { deleteDrop } from "@/app/actions";

export function DeleteDropButton({ dropId }: { dropId: number }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-shop-muted">Excluir este drop e as peças?</p>
          <button
            type="button"
            disabled={pending}
            className="h-10 rounded-full bg-shop-accent px-4 text-sm text-white disabled:opacity-60"
            onClick={async () => {
              setPending(true);
              setError(null);
              try {
                const result = await deleteDrop(dropId);
                if (result?.error) setError(result.error);
              } catch {
                // redirect para a lista
              }
              setPending(false);
            }}
          >
            {pending ? "Excluindo…" : "Excluir"}
          </button>
          <button
            type="button"
            disabled={pending}
            className="h-10 rounded-full border border-black/10 px-4 text-sm disabled:opacity-60"
            onClick={() => setConfirming(false)}
          >
            Cancelar
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="h-10 rounded-full border border-shop-accent px-4 text-sm text-shop-accent"
          onClick={() => setConfirming(true)}
        >
          Excluir drop
        </button>
      )}
      {error ? <p className="text-sm text-shop-accent">{error}</p> : null}
    </div>
  );
}

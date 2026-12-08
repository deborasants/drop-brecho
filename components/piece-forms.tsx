"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deletePiece, movePiece, savePiece } from "@/app/actions";
import type { Piece } from "@/lib/drop-data";

const field =
  "h-11 w-full rounded-2xl border border-black/10 bg-white px-3 outline-none ring-[#9c4a32] focus:ring-2";

export function AddPieceForm({ dropId }: { dropId: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="grid gap-3 rounded-[24px] border border-dashed border-black/15 bg-white p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        const form = event.currentTarget;
        const result = await savePiece(new FormData(form));
        setPending(false);
        if (result?.error) setError(result.error);
        else {
          setError(null);
          form.reset();
          router.refresh();
        }
      }}
    >
      <input type="hidden" name="dropId" value={dropId} />
      <p className="text-xs uppercase tracking-[0.14em] text-[#9c4a32]">Adicionar peça</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 sm:col-span-2">
          <span className="text-sm">Nome</span>
          <input name="name" required className={field} placeholder="Vestido midi floral" />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Preço</span>
          <input name="price" required inputMode="decimal" className={field} placeholder="129.90" />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Tamanho</span>
          <input name="size" required className={field} placeholder="M" />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className="text-sm">Medidas</span>
          <input name="measurements" required className={field} placeholder="Busto 90 · Cintura 74" />
        </label>
      </div>
      {error ? <p className="text-sm text-[#9c4a32]">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="h-11 rounded-full bg-[#1f1a17] px-5 text-white disabled:opacity-60"
      >
        Salvar peça
      </button>
    </form>
  );
}

export function PieceEditor({ dropId, piece }: { dropId: number; piece: Piece }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<{ error: string | null }>) {
    setPending(true);
    const result = await action();
    setPending(false);
    if (result?.error) setError(result.error);
    else {
      setError(null);
      router.refresh();
    }
  }

  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        await run(() => savePiece(new FormData(event.currentTarget)));
      }}
    >
      <input type="hidden" name="dropId" value={dropId} />
      <input type="hidden" name="pieceId" value={piece.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 sm:col-span-2">
          <span className="text-sm">Nome</span>
          <input name="name" required defaultValue={piece.name} className={field} />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Preço</span>
          <input name="price" required defaultValue={piece.price} className={field} />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Tamanho</span>
          <input name="size" required defaultValue={piece.size} className={field} />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className="text-sm">Medidas</span>
          <input name="measurements" required defaultValue={piece.measurements} className={field} />
        </label>
      </div>
      {error ? <p className="text-sm text-[#9c4a32]">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-full bg-[#1f1a17] px-4 text-sm text-white disabled:opacity-60"
        >
          Atualizar
        </button>
        <button
          type="button"
          disabled={pending}
          className="h-10 rounded-full border border-black/10 px-4 text-sm disabled:opacity-60"
          onClick={() => run(() => movePiece(piece.id, dropId, "up"))}
        >
          Subir
        </button>
        <button
          type="button"
          disabled={pending}
          className="h-10 rounded-full border border-black/10 px-4 text-sm disabled:opacity-60"
          onClick={() => run(() => movePiece(piece.id, dropId, "down"))}
        >
          Descer
        </button>
        <button
          type="button"
          disabled={pending}
          className="h-10 rounded-full border border-[#9c4a32]/40 px-4 text-sm text-[#9c4a32] disabled:opacity-60"
          onClick={() => run(() => deletePiece(piece.id, dropId))}
        >
          Remover
        </button>
      </div>
    </form>
  );
}

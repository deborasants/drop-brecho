"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { deleteDrop, startDrop } from "@/app/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { DropStatus } from "@/lib/drop-data";

const item = "rounded-xl px-3 py-2 focus:bg-shop-paper";

export function DropListActions({
  dropId,
  status,
  href,
}: {
  dropId: number;
  status: DropStatus;
  href: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState<"start" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex justify-end">
      <DropdownMenu
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setConfirming(false);
            setError(null);
          }
        }}
      >
        <DropdownMenuTrigger
          aria-label="Ações do drop"
          className="inline-flex size-10 items-center justify-center rounded-full border border-black/10 text-shop-ink outline-none"
        >
          <MoreHorizontal className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52 rounded-2xl border-black/10 bg-white p-1 text-shop-ink">
          {confirming ? (
            <div className="grid gap-2 px-3 py-2">
              <p className="text-sm text-shop-muted">Excluir este drop e as peças?</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pending === "delete"}
                  className="h-9 rounded-full bg-shop-accent px-3 text-sm text-white disabled:opacity-60"
                  onClick={async () => {
                    setPending("delete");
                    setError(null);
                    try {
                      const result = await deleteDrop(dropId);
                      if (result?.error) setError(result.error);
                    } catch {
                      // redirect para a lista
                    }
                    setPending(null);
                  }}
                >
                  {pending === "delete" ? "Excluindo…" : "Excluir"}
                </button>
                <button
                  type="button"
                  disabled={pending === "delete"}
                  className="h-9 rounded-full border border-black/10 px-3 text-sm disabled:opacity-60"
                  onClick={() => {
                    setConfirming(false);
                    setError(null);
                  }}
                >
                  Cancelar
                </button>
              </div>
              {error ? <p className="text-xs text-shop-accent">{error}</p> : null}
            </div>
          ) : (
            <>
              {status === "scheduled" ? (
                <DropdownMenuItem
                  className={item}
                  disabled={pending === "start"}
                  onSelect={async (event) => {
                    event.preventDefault();
                    setPending("start");
                    setError(null);
                    const result = await startDrop(dropId);
                    setPending(null);
                    if (result?.error) {
                      setError(result.error);
                      return;
                    }
                    setOpen(false);
                    router.refresh();
                  }}
                >
                  {pending === "start" ? "Iniciando…" : "Iniciar"}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem asChild className={item}>
                <Link href={status === "ended" ? `/admin/fila/${dropId}` : href}>
                  {status === "ended" ? "Fila de atendimento" : "Editar"}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                className={`${item} text-shop-accent focus:text-shop-accent`}
                onSelect={(event) => {
                  event.preventDefault();
                  setConfirming(true);
                }}
              >
                Excluir
              </DropdownMenuItem>
              {error ? <p className="px-3 py-1 text-xs text-shop-accent">{error}</p> : null}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

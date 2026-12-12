"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addPiecePhoto, deletePiece, movePiece, savePiece } from "@/app/actions";
import { PhotoImg } from "@/components/photo-img";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { AdminCard } from "@/components/admin-card";
import { BlockCredentialFill } from "@/components/block-credential-fill";
import { PieceView, type PieceViewPhoto } from "@/components/piece-view";
import type { Piece } from "@/lib/drop-data";
import { formatBRL } from "@/lib/format";

const field =
  "h-11 w-full rounded-2xl border border-black/10 bg-white px-3 outline-none ring-shop-accent focus:ring-2";
const area =
  "min-h-24 w-full rounded-2xl border border-black/10 bg-white px-3 py-2 outline-none ring-shop-accent focus:ring-2";

type DraftPhoto = { id: string; file: File; url: string };

function PhotoPicker({
  drafts,
  onAdd,
  onRemove,
}: {
  drafts: DraftPhoto[];
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="space-y-2 sm:col-span-2">
      <span className="text-sm">Fotos</span>
      <label className="block">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="block w-full text-sm text-shop-muted file:mr-3 file:rounded-full file:border-0 file:bg-shop-ink file:px-4 file:py-2 file:text-sm file:text-white"
          onChange={(event) => {
            const picked = [...(event.target.files ?? [])];
            if (picked.length) onAdd(picked);
            event.target.value = "";
          }}
        />
      </label>
      <p className="text-xs text-shop-muted">
        Tamanho ideal: 800 × 800 px, proporção 1:1. Fotos grandes são reduzidas antes do envio.
      </p>
      {drafts.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {drafts.map((photo, index) => (
            <li key={photo.id} className="space-y-1">
              <img src={photo.url} alt="" className="h-24 w-24 rounded-xl object-cover" />
              <button
                type="button"
                onClick={() => onRemove(photo.id)}
                className="block text-xs text-shop-muted underline"
              >
                Tirar {index + 1}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function useDraftPhotos() {
  const [drafts, setDrafts] = useState<DraftPhoto[]>([]);
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;

  useEffect(() => {
    return () => {
      for (const photo of draftsRef.current) URL.revokeObjectURL(photo.url);
    };
  }, []);

  const [preparing, setPreparing] = useState(false);

  async function add(files: File[]) {
    setPreparing(true);
    try {
      const next = await Promise.all(
        files.map(async (file) => {
          const shrunk = await shrinkPhoto(file);
          return { id: crypto.randomUUID(), file: shrunk, url: URL.createObjectURL(shrunk) };
        }),
      );
      setDrafts((current) => [...current, ...next]);
    } finally {
      setPreparing(false);
    }
  }

  function remove(id: string) {
    setDrafts((current) => {
      const found = current.find((photo) => photo.id === id);
      if (found) URL.revokeObjectURL(found.url);
      return current.filter((photo) => photo.id !== id);
    });
  }

  function clear() {
    for (const photo of draftsRef.current) URL.revokeObjectURL(photo.url);
    setDrafts([]);
  }

  return { drafts, preparing, add, remove, clear };
}

function PiecePreview({
  open,
  onClose,
  name,
  price,
  size,
  measurements,
  details,
  photos,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  price: number;
  size: string;
  measurements: string;
  details: string;
  photos: PieceViewPhoto[];
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Prévia da peça"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] bg-shop-paper p-4 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-shop-muted">Prévia</p>
          <button type="button" onClick={onClose} className="text-sm underline">
            Fechar
          </button>
        </div>
        <PieceView
          name={name}
          price={price}
          size={size}
          measurements={measurements}
          details={details}
          photos={photos}
        />
      </div>
    </div>
  );
}

function readPiece(form: HTMLFormElement, photos: PieceViewPhoto[]) {
  const data = new FormData(form);
  return {
    name: String(data.get("name") ?? "").trim(),
    price: Number(String(data.get("price") ?? "").replace(",", ".")),
    size: String(data.get("size") ?? "").trim(),
    measurements: String(data.get("measurements") ?? "").trim(),
    details: String(data.get("details") ?? "").trim(),
    photos,
  };
}

async function uploadDrafts(pieceId: number, dropId: number, drafts: DraftPhoto[]) {
  if (drafts.length === 0) return null;
  const body = new FormData();
  for (const photo of drafts) body.append("photo", photo.file);
  const result = await addPiecePhoto(pieceId, dropId, body);
  return result?.error ?? null;
}

export function AddPieceForm({ dropId }: { dropId: number }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const { drafts, preparing, add, remove, clear } = useDraftPhotos();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<ReturnType<typeof readPiece> | null>(null);

  return (
    <form
      ref={formRef}
      autoComplete="off"
      className="grid gap-3 rounded-[24px] border border-dashed border-black/15 bg-white p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (preparing) return;
        const form = event.currentTarget;
        setPending(true);
        try {
          const result = await savePiece(new FormData(form));
          const pieceId = result && "pieceId" in result ? result.pieceId : null;
          if (result?.error || !pieceId) {
            setError(result?.error ?? "Não consegui criar a peça.");
            return;
          }
          const photoError = await uploadDrafts(pieceId, dropId, drafts);
          if (photoError) {
            setError(photoError);
            router.refresh();
            return;
          }
          setError(null);
          form.reset();
          clear();
          router.refresh();
        } catch {
          setError("Não consegui enviar as fotos. Cada uma pode ter no máximo 5 MB.");
        } finally {
          setPending(false);
        }
      }}
    >
      <BlockCredentialFill />
      <input type="hidden" name="dropId" value={dropId} />
      <p className="text-xs uppercase tracking-[0.14em] text-shop-accent">Adicionar peça</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 sm:col-span-2">
          <span className="text-sm">Nome</span>
          <input name="name" required autoComplete="off" className={field} placeholder="Vestido midi floral" />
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
        <label className="space-y-1 sm:col-span-2">
          <span className="text-sm">
            Detalhes <span className="text-shop-muted">(opcional)</span>
          </span>
          <textarea
            name="details"
            rows={3}
            className={area}
            placeholder="Tecido, estado, algum detalhe da peça"
          />
        </label>
        <PhotoPicker drafts={drafts} onAdd={add} onRemove={remove} />
      </div>
      {error ? <p className="text-sm text-shop-accent">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending || preparing}
          className="h-11 rounded-full bg-shop-ink px-5 text-white disabled:opacity-60"
        >
          {preparing ? "Preparando fotos…" : pending ? "Salvando…" : "Salvar peça"}
        </button>
        <button
          type="button"
          className="h-11 rounded-full border border-black/10 px-5 text-sm"
          onClick={() => {
            if (!formRef.current) return;
            setPreview(
              readPiece(
                formRef.current,
                drafts.map((photo) => ({ src: photo.url, alt: photo.file.name })),
              ),
            );
          }}
        >
          Prévia
        </button>
      </div>
      {preview ? <PiecePreview open onClose={() => setPreview(null)} {...preview} /> : null}
    </form>
  );
}

export function PieceEditor({ dropId, piece }: { dropId: number; piece: Piece }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const { drafts, preparing, add, remove, clear } = useDraftPhotos();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<ReturnType<typeof readPiece> | null>(null);

  const savedPhotos = piece.photos.flatMap((photo) =>
    photo.url ? [{ src: photo.url, alt: photo.alt }] : [],
  );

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
      ref={formRef}
      autoComplete="off"
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (preparing) return;
        setPending(true);
        try {
          const result = await savePiece(new FormData(event.currentTarget));
          if (result?.error) {
            setError(result.error);
            return;
          }
          const photoError = await uploadDrafts(piece.id, dropId, drafts);
          if (photoError) {
            setError(photoError);
            return;
          }
          setError(null);
          clear();
          router.refresh();
        } catch {
          setError("Não consegui enviar as fotos. Cada uma pode ter no máximo 5 MB.");
        } finally {
          setPending(false);
        }
      }}
    >
      <BlockCredentialFill />
      <input type="hidden" name="dropId" value={dropId} />
      <input type="hidden" name="pieceId" value={piece.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 sm:col-span-2">
          <span className="text-sm">Nome</span>
          <input name="name" required autoComplete="off" defaultValue={piece.name} className={field} />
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
        <label className="space-y-1 sm:col-span-2">
          <span className="text-sm">
            Detalhes <span className="text-shop-muted">(opcional)</span>
          </span>
          <textarea
            name="details"
            rows={3}
            defaultValue={piece.details}
            className={area}
            placeholder="Tecido, estado, algum detalhe da peça"
          />
        </label>
        <PhotoPicker drafts={drafts} onAdd={add} onRemove={remove} />
      </div>
      {savedPhotos.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {savedPhotos.map((photo) => (
            <PhotoImg
              key={photo.src}
              src={photo.src}
              alt={photo.alt}
              width={240}
              className="h-24 w-24 rounded-xl object-cover"
            />
          ))}
        </div>
      ) : null}
      {error ? <p className="text-sm text-shop-accent">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending || preparing}
          className="h-10 rounded-full bg-shop-ink px-4 text-sm text-white disabled:opacity-60"
        >
          {preparing ? "Preparando fotos…" : pending ? "Salvando…" : "Salvar"}
        </button>
        <button
          type="button"
          className="h-10 rounded-full border border-black/10 px-4 text-sm"
          onClick={() => {
            if (!formRef.current) return;
            setPreview(
              readPiece(formRef.current, [
                ...savedPhotos,
                ...drafts.map((photo) => ({ src: photo.url, alt: photo.file.name })),
              ]),
            );
          }}
        >
          Prévia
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
          className="h-10 rounded-full border border-shop-accent px-4 text-sm text-shop-accent disabled:opacity-60"
          onClick={() => run(() => deletePiece(piece.id, dropId))}
        >
          Remover
        </button>
      </div>
      {preview ? <PiecePreview open onClose={() => setPreview(null)} {...preview} /> : null}
    </form>
  );
}

export function PieceCard({ dropId, piece }: { dropId: number; piece: Piece }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  return (
    <AdminCard className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.14em] text-shop-accent">Peça {piece.position}</p>
          <h2 className="truncate font-serif text-2xl">{piece.name}</h2>
          <p className="text-sm text-shop-muted">
            {formatBRL(piece.price)} · tam. {piece.size}
          </p>
        </div>
        <button
          type="button"
          className="h-10 shrink-0 rounded-full border border-black/10 px-4 text-sm"
          onClick={() => {
            setMounted(true);
            setOpen((value) => !value);
          }}
        >
          {open ? "Ver menos" : "Ver mais"}
        </button>
      </div>
      {mounted ? (
        <div className={open ? undefined : "hidden"}>
          <PieceEditor dropId={dropId} piece={piece} />
        </div>
      ) : null}
    </AdminCard>
  );
}

"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PieceArt } from "@/components/piece-art";
import { formatBRL } from "@/lib/format";

const photoArrow =
  "absolute top-1/2 z-10 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-shop-ink shadow-sm disabled:opacity-40";

export type PieceViewPhoto = { src: string; alt: string };

export function PieceView({
  name,
  price,
  size,
  measurements,
  details = "",
  photos,
  mockPosition,
  photoOnly = false,
  controls,
}: {
  name: string;
  price: number;
  size: string;
  measurements: string;
  details?: string;
  photos: PieceViewPhoto[];
  mockPosition?: number;
  photoOnly?: boolean;
  controls?: ReactNode;
}) {
  const real = photos.filter((photo) => photo.src);
  const photoCount = real.length > 0 ? real.length : mockPosition ? 2 : 0;
  const [frame, setFrame] = useState(1);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const key = real.map((photo) => photo.src).join("|");

  useEffect(() => {
    setFrame(1);
  }, [key]);

  const current = Math.min(frame, Math.max(photoCount, 1));

  return (
    <div className="space-y-4">
      <figure className="overflow-hidden rounded-[28px] border border-black/10 bg-white shadow-sm">
        <div
          className="relative aspect-square touch-pan-y bg-shop-wash"
          onPointerDown={(event) => {
            if (event.button !== 0 || photoCount < 2) return;
            try {
              event.currentTarget.setPointerCapture(event.pointerId);
            } catch {
              // O navegador recusa a captura se o ponteiro já foi solto.
            }
            swipe.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerCancel={() => {
            swipe.current = null;
          }}
          onPointerUp={(event) => {
            const start = swipe.current;
            swipe.current = null;
            if (!start || photoCount < 2) return;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy)) return;
            setFrame((value) => Math.min(photoCount, Math.max(1, value + (dx < 0 ? 1 : -1))));
          }}
        >
          {photoCount === 0 ? (
            <p className="flex h-full items-center justify-center text-sm text-shop-muted">Sem foto</p>
          ) : (
            <PieceArt
              piece={mockPosition ?? 1}
              frame={current}
              label={real[current - 1]?.alt ?? name}
              src={real[current - 1]?.src}
            />
          )}
          {controls ? (
            <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between">
              {controls}
            </div>
          ) : null}
          {photoCount > 1 ? (
            <>
              <button
                type="button"
                aria-label="Foto anterior"
                disabled={current <= 1}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => setFrame((value) => Math.max(1, value - 1))}
                className={`${photoArrow} left-3`}
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                aria-label="Próxima foto"
                disabled={current >= photoCount}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => setFrame((value) => Math.min(photoCount, value + 1))}
                className={`${photoArrow} right-3`}
              >
                <ChevronRight className="size-5" />
              </button>
            </>
          ) : null}
          {photoOnly && photoCount > 1 ? (
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
              {Array.from({ length: photoCount }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={`Foto ${index + 1}`}
                  onClick={() => setFrame(index + 1)}
                  className={`h-2.5 w-2.5 rounded-full ${current === index + 1 ? "bg-white" : "bg-white/50"}`}
                />
              ))}
            </div>
          ) : null}
        </div>
        {photoCount > 0 && !photoOnly ? (
          <figcaption className="flex items-center justify-between px-4 py-3 text-sm text-shop-muted">
            <span>
              Foto {current} de {photoCount}
            </span>
            <span className="flex gap-2">
              {Array.from({ length: photoCount }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={`Foto ${index + 1}`}
                  onClick={() => setFrame(index + 1)}
                  className={`h-2.5 w-2.5 rounded-full ${current === index + 1 ? "bg-shop-accent" : "bg-black/20"}`}
                />
              ))}
            </span>
          </figcaption>
        ) : null}
      </figure>

      {photoOnly ? null : (
      <div className="space-y-2">
        <h2 className="font-serif text-3xl leading-tight">{name || "Peça"}</h2>
        <p className="text-lg">
          {Number.isFinite(price) ? formatBRL(price) : "Preço"} · tam. {size || "—"}
        </p>
        {measurements ? <p className="text-sm leading-relaxed text-shop-muted">{measurements}</p> : null}
        {details ? <p className="text-sm leading-relaxed">{details}</p> : null}
      </div>
      )}
    </div>
  );
}

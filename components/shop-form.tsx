"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveShop } from "@/app/actions";
import { AdminCard } from "@/components/admin-card";
import { ShopLogo } from "@/components/shop-logo";
import type { Shop } from "@/lib/shop";

const field =
  "h-11 w-full rounded-2xl border border-black/10 bg-white px-3 outline-none ring-shop-accent focus:ring-2";

export function ShopForm({ shop }: { shop: Shop }) {
  const [accent, setAccent] = useState(shop.accent);
  const [ink, setInk] = useState(shop.ink);
  const [paper, setPaper] = useState(shop.paper);
  const [logoPreview, setLogoPreview] = useState(shop.logoUrl);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const router = useRouter();

  return (
    <AdminCard>
      <form
        className="space-y-6"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          setError(null);
          const result = await saveShop(new FormData(event.currentTarget));
          if (result?.error) setError(result.error);
          else router.refresh();
          setPending(false);
        }}
      >
        <div className="space-y-3">
          <p className="text-sm font-medium">Logo</p>
          <ShopLogo src={logoPreview} className="h-16 w-auto max-w-[12rem] object-contain" />
          <input
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="block w-full text-sm text-shop-muted file:mr-3 file:rounded-full file:border-0 file:bg-shop-ink file:px-4 file:py-2 file:text-sm file:text-white"
            onChange={(event) => {
              const file = event.target.files?.[0];
              setLogoPreview(file ? URL.createObjectURL(file) : shop.logoUrl);
            }}
          />
          {shop.logoUrl ? (
            <label className="flex items-center gap-2 text-sm text-shop-muted">
              <input name="removeLogo" type="checkbox" value="1" className="size-4" />
              Remover logo
            </label>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <ColorField label="Destaque" name="accent" value={accent} onChange={setAccent} />
          <ColorField label="Texto" name="ink" value={ink} onChange={setInk} />
          <ColorField label="Fundo" name="paper" value={paper} onChange={setPaper} />
        </div>

        <div
          className="rounded-2xl border border-black/10 p-4"
          style={{ background: paper, color: ink }}
        >
          <p className="text-xs uppercase tracking-[0.16em]" style={{ color: accent }}>
            Prévia
          </p>
          <p className="mt-2 font-serif text-3xl">Drop de sábado</p>
          <span
            className="mt-4 inline-flex h-10 items-center rounded-full px-4 text-sm text-white"
            style={{ background: accent }}
          >
            Quero
          </span>
        </div>

        {error ? <p className="text-sm text-shop-accent">{error}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-full bg-shop-accent px-5 text-white disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar"}
        </button>
      </form>
    </AdminCard>
  );
}

function ColorField({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="space-y-2 text-sm">
      <span>{label}</span>
      <input
        name={name}
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${field} h-14 cursor-pointer p-1`}
      />
    </label>
  );
}

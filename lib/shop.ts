import { cache, type CSSProperties } from "react";
import { createServiceClient } from "@/lib/supabase/service";

export type Shop = {
  accent: string;
  ink: string;
  paper: string;
  logoUrl: string | null;
};

export const DEFAULT_SHOP: Shop = {
  accent: "#9c4a32",
  ink: "#241c18",
  paper: "#f6f1ea",
  logoUrl: null,
};

const HEX = /^#[0-9a-f]{6}$/;

export function shopColors(shop: Shop): CSSProperties {
  return {
    "--shop-accent": shop.accent,
    "--shop-ink": shop.ink,
    "--shop-paper": shop.paper,
    "--shop-muted": `color-mix(in srgb, ${shop.ink} 55%, ${shop.paper})`,
    "--shop-wash": `color-mix(in srgb, ${shop.ink} 8%, ${shop.paper})`,
  } as CSSProperties;
}

export function parseShopColor(value: string): string | null {
  const raw = value.trim().toLowerCase();
  const expanded =
    raw.length === 4 ? `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}` : raw;
  return HEX.test(expanded) ? expanded : null;
}

export const getShop = cache(async function getShop(): Promise<Shop> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return DEFAULT_SHOP;
  }

  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("shop")
      .select("accent, ink, paper, logo_path, updated_at")
      .eq("id", 1)
      .maybeSingle();
    if (error || !data) return DEFAULT_SHOP;

    const accent = parseShopColor(String(data.accent ?? "")) ?? DEFAULT_SHOP.accent;
    const ink = parseShopColor(String(data.ink ?? "")) ?? DEFAULT_SHOP.ink;
    const paper = parseShopColor(String(data.paper ?? "")) ?? DEFAULT_SHOP.paper;
    const logoPath = typeof data.logo_path === "string" ? data.logo_path : null;
    const version = encodeURIComponent(String(data.updated_at ?? ""));

    return {
      accent,
      ink,
      paper,
      logoUrl: logoPath
        ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/shop/${logoPath}?v=${version}`
        : null,
    };
  } catch {
    return DEFAULT_SHOP;
  }
});

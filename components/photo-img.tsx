"use client";

import { useState } from "react";

function sizedPhoto(src: string, width: number) {
  const marker = "/storage/v1/object/public/";
  const index = src.indexOf(marker);
  if (index === -1) return src;
  const rendered = `${src.slice(0, index)}/storage/v1/render/image/public/${src.slice(index + marker.length)}`;
  const [base, query = ""] = rendered.split("?");
  const params = new URLSearchParams(query);
  params.set("width", String(width));
  params.set("quality", "70");
  params.set("resize", "cover");
  return `${base}?${params.toString()}`;
}

export function PhotoImg({
  src,
  alt,
  width,
  className,
  loading = "lazy",
}: {
  src: string;
  alt: string;
  width: number;
  className?: string;
  loading?: "eager" | "lazy";
}) {
  const [failed, setFailed] = useState(false);
  const shown = failed ? src : sizedPhoto(src, width);

  return (
    <img
      src={shown}
      alt={alt}
      className={className}
      loading={loading}
      decoding="async"
      onError={() => {
        if (!failed && shown !== src) setFailed(true);
      }}
    />
  );
}

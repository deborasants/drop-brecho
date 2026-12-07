"use client";

import { registerCall } from "@/app/actions";

export function CallLink({ entryId, href }: { entryId: number; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        void registerCall(entryId);
      }}
      className="inline-flex h-10 items-center rounded-full bg-[#128C7E] px-4 text-sm font-medium text-white"
    >
      Chamar no WhatsApp
    </a>
  );
}

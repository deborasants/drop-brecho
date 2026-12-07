"use client";

import { useState } from "react";
import { setStanding } from "@/app/actions";
import type { Standing } from "@/lib/drop-data";

const options: { value: Standing; label: string }[] = [
  { value: "ok", label: "Normal" },
  { value: "reduced", label: "Prioridade reduzida" },
  { value: "blocked", label: "Lista negra" },
];

export function StandingButtons({
  participantId,
  standing,
}: {
  participantId: number;
  standing: Standing;
}) {
  const [current, setCurrent] = useState(standing);
  const [pending, setPending] = useState(false);

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={pending || current === option.value}
          onClick={async () => {
            setPending(true);
            const result = await setStanding(participantId, option.value);
            setPending(false);
            if (!result?.error) setCurrent(option.value);
          }}
          className={`h-9 rounded-full px-3 text-sm ${
            current === option.value ? "bg-[#1f1a17] text-white" : "border border-black/10"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

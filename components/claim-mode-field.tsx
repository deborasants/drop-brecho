"use client";

import type { ClaimMode } from "@/lib/keywords";

const options: { value: ClaimMode; label: string; hint: string }[] = [
  { value: "button", label: "Botão", hint: "A cliente toca em Quero." },
  { value: "keyword", label: "Chave", hint: "Cada roupa ganha uma palavra aleatória." },
];

export function ClaimModeField({ defaultValue }: { defaultValue: ClaimMode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm">Entrada na fila</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="cursor-pointer rounded-2xl border border-black/10 px-3 py-3 has-[:checked]:border-[#1f1a17] has-[:checked]:bg-[#1f1a17] has-[:checked]:text-white"
          >
            <input
              type="radio"
              name="claimMode"
              value={option.value}
              defaultChecked={defaultValue === option.value}
              className="sr-only"
            />
            <span className="block text-sm font-medium">{option.label}</span>
            <span className="mt-1 block text-xs leading-snug opacity-80">{option.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

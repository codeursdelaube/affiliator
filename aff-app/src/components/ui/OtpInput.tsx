"use client";

import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";

/**
 * Code à 6 chiffres : 6 cases de 48px, passage automatique, collage du code entier.
 * La valeur complète part dans un champ caché `name`. `onComplete` est appelé quand les 6 chiffres sont saisis.
 */
export function OtpInput({
  name,
  label,
  length = 6,
  invalid,
  describedBy,
  onComplete,
}: {
  name: string;
  label: string;
  length?: number;
  invalid?: boolean;
  describedBy?: string;
  onComplete?: () => void;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array(length).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  function update(next: string[]) {
    setDigits(next);
    if (next.every((d) => d !== "")) queueMicrotask(() => onComplete?.());
  }

  function setAt(index: number, value: string) {
    const clean = value.replace(/\D/g, "");
    if (clean.length > 1) return fill(index, clean);
    const next = [...digits];
    next[index] = clean;
    update(next);
    if (clean && index < length - 1) refs.current[index + 1]?.focus();
  }

  function fill(from: number, value: string) {
    const next = [...digits];
    for (let i = 0; i < value.length && from + i < length; i++) next[from + i] = value[i];
    update(next);
    refs.current[Math.min(from + value.length, length - 1)]?.focus();
  }

  function onKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) refs.current[index - 1]?.focus();
    if (e.key === "ArrowLeft" && index > 0) refs.current[index - 1]?.focus();
    if (e.key === "ArrowRight" && index < length - 1) refs.current[index + 1]?.focus();
  }

  function onPaste(index: number, e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!text) return;
    e.preventDefault();
    fill(index, text);
  }

  return (
    <fieldset className="m-0 border-0 p-0" aria-describedby={describedBy}>
      <legend className="sr-only">{label}</legend>
      <input type="hidden" name={name} value={digits.join("")} />
      <div className="grid grid-cols-6 gap-2">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={d}
            onChange={(e) => setAt(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPaste={(e) => onPaste(i, e)}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            pattern="[0-9]*"
            maxLength={length}
            autoFocus={i === 0}
            aria-label={`Chiffre ${i + 1} sur ${length}`}
            aria-invalid={invalid || undefined}
            className="h-12 w-full min-w-0 rounded-xl border-[1.5px] border-line-strong bg-bg text-center text-xl font-bold focus:border-2 focus:border-green-dark focus:bg-surface focus:outline-none aria-invalid:border-danger"
          />
        ))}
      </div>
    </fieldset>
  );
}

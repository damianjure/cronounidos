"use client";
import { useState } from "react";

type Call = (
  shared: boolean,
) => Promise<{ ok: true } | { ok: false; message: string }>;

/**
 * Applies the new state at once and puts the previous one back when the save
 * fails. Returns the message to show, or null when it saved.
 */
export async function changeSlidesShare(
  next: boolean,
  call: Call,
  apply: (shared: boolean) => void,
): Promise<string | null> {
  apply(next);
  const result = await call(next).catch(() => ({
    ok: false as const,
    message:
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
  }));
  if (result.ok) return null;
  apply(!next);
  return result.message;
}

/** «Pasar las diapositivas a Multimedia»: Multimedia gets only the link. */
export function ShareSlides({
  checked,
  saved,
  disabled,
  onChange,
}: {
  checked: boolean;
  /** Whether the activity already exists in the saved draft. */
  saved: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => Promise<string | null>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <div className="stack">
      <label className="check-row">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled || pending || !saved}
          onChange={async (e) => {
            setPending(true);
            setError(null);
            setError(await onChange(e.target.checked));
            setPending(false);
          }}
        />
        Pasar las diapositivas a Multimedia
      </label>
      <p className="muted">
        {saved
          ? "Multimedia recibe solo el enlace, cuando la reunión esté publicada."
          : "Guardá la reunión primero para poder pasar las diapositivas."}
      </p>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

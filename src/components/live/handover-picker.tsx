"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

// F15B: choosing a person sends nothing; only «Enviar oferta» does.
export function HandoverPicker({
  candidates,
  disabled,
  error,
  onSend,
  onCancel,
}: {
  candidates: { userId: string; name: string | null; detail?: string | null }[];
  disabled: boolean;
  error: string | null;
  onSend: (userId: string) => void;
  onCancel: () => void;
}) {
  const [chosen, setChosen] = useState("");
  return (
    <>
      <label className="field">
        Persona que recibe el control
        <select
          value={chosen}
          disabled={disabled}
          onChange={(e) => setChosen(e.target.value)}
        >
          <option value="" disabled>
            Elegir quién recibe
          </option>
          {candidates
            .filter((c) => c.name)
            .map((c) => (
              <option key={c.userId} value={c.userId}>
                {c.detail ? `${c.name} · ${c.detail}` : c.name}
              </option>
            ))}
        </select>
        {error && (
          <span role="alert" className="muted">
            {error}
          </span>
        )}
      </label>
      <Button disabled={disabled || !chosen} onClick={() => onSend(chosen)}>
        Enviar oferta
      </Button>
      <Button variant="outline" onClick={onCancel}>
        Cancelar
      </Button>
    </>
  );
}

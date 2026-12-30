"use client";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { SHARE_NOTE, shareInvitation } from "@/lib/share";

/**
 * A just-created link, shown once: copy or share it. With `text`, a message
 * written for one person, that is what is copied and shared.
 */
export function LinkShare({
  url,
  text,
  onSent,
}: {
  url: string;
  text?: string;
  /** It was copied or handed to the share sheet; not a proof of delivery. */
  onSent?: () => void;
}) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  return (
    <div className="field">
      <label htmlFor={`${id}-url`}>Enlace (se muestra una vez)</label>
      <input id={`${id}-url`} readOnly value={url} />
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          navigator.clipboard
            ?.writeText(text ?? url)
            .then(() => {
              setCopied(true);
              onSent?.();
            })
            .catch(() => setCopied(false))
        }
      >
        {copied ? "Copiado" : text ? "Copiar mensaje" : "Copiar enlace"}
      </Button>{" "}
      <Button
        type="button"
        variant="outline"
        onClick={async () => {
          const r = await shareInvitation(
            url,
            {
              share:
                typeof navigator.share === "function"
                  ? (d) => navigator.share(d)
                  : undefined,
              clipboard: navigator.clipboard,
            },
            text,
          );
          setShared(r);
          if (r === "shared" || r === "copied") onSent?.();
        }}
      >
        Compartir
      </Button>
      <p className="muted" role="status">
        {shared === "copied"
          ? "Enlace copiado: pegalo donde quieras enviarlo. "
          : ""}
        {SHARE_NOTE}
      </p>
    </div>
  );
}

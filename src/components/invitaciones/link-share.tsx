"use client";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { SHARE_NOTE, shareInvitation } from "@/lib/share";

/** A just-created link, shown once: copy or share it. */
export function LinkShare({ url }: { url: string }) {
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
            ?.writeText(url)
            .then(() => setCopied(true))
            .catch(() => setCopied(false))
        }
      >
        {copied ? "Copiado" : "Copiar enlace"}
      </Button>{" "}
      <Button
        type="button"
        variant="outline"
        onClick={async () => {
          const r = await shareInvitation(url, {
            share:
              typeof navigator.share === "function"
                ? (d) => navigator.share(d)
                : undefined,
            clipboard: navigator.clipboard,
          });
          setShared(r);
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

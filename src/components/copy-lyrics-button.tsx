"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { copyLyrics } from "@/lib/music/copy-lyrics";

// Acción con icono para copiar la letra completa. El toast aparece solo si el
// navegador confirmó la copia; si no, un aviso fijo dice que no se pudo.
export function CopyLyricsButton({
  lyrics,
  title,
}: {
  lyrics: string;
  title: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-label={`Copiar la letra de ${title}`}
        onClick={async () => {
          const ok = await copyLyrics(
            typeof navigator === "undefined" ? undefined : navigator.clipboard,
            lyrics,
          );
          setFailed(!ok);
          if (ok) toast.success("Letra copiada", { id: "lyrics-copied" });
        }}
      >
        <Copy aria-hidden="true" size={16} /> Copiar letra
      </Button>
      {failed && (
        <p className="notice error" role="alert">
          No se pudo copiar la letra. Probá de nuevo.
        </p>
      )}
    </>
  );
}

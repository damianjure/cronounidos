"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { copyLyrics } from "@/lib/music/copy-lyrics";

// Acción con icono para copiar la letra completa. El aviso aparece solo si el
// navegador confirmó la copia; si no, se dice que no se pudo.
export function CopyLyricsButton({
  lyrics,
  title,
}: {
  lyrics: string;
  title: string;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-label={`Copiar la letra de ${title}`}
      onClick={async () => {
        const ok = await copyLyrics(
          typeof navigator === "undefined" ? undefined : navigator.clipboard,
          lyrics,
        );
        if (ok) toast.success("Letra copiada", { id: "lyrics-copied" });
        else toast.error("No se pudo copiar la letra");
      }}
    >
      <Copy aria-hidden="true" size={16} /> Copiar letra
    </Button>
  );
}

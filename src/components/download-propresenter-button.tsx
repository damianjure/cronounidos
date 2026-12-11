"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatForProPresenter,
  proPresenterFileName,
} from "@/lib/music/propresenter";

// Descarga la letra como .txt listo para importar en ProPresenter
// (Archivo > Importar > Archivo…): una diapositiva por párrafo.
export function DownloadProPresenterButton({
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
      aria-label={`Descargar ${title} para ProPresenter`}
      onClick={() => {
        const url = URL.createObjectURL(
          new Blob([formatForProPresenter(lyrics)], {
            type: "text/plain;charset=utf-8",
          }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = proPresenterFileName(title);
        a.click();
        URL.revokeObjectURL(url);
      }}
    >
      <Download aria-hidden="true" size={16} /> Descargar para ProPresenter
    </Button>
  );
}

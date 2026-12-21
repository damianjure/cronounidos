"use client";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { safeUrl } from "@/lib/editor/model";

export type NewLink = { id: string; name: string; url: string };

// «+ Pegar un enlace»: link, title and optional note. The link is saved in the
// catalog (so it can be reused) and handed back to be linked to the block.
export function PasteLink({
  disabled,
  onCreate,
}: {
  disabled: boolean;
  onCreate: (input: {
    url: string;
    title: string;
    note: string;
  }) => Promise<NewLink | { message: string }>;
}) {
  const ids = [useId(), useId(), useId()];
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  async function add() {
    if (!safeUrl.safeParse(url.trim()).success) {
      setMessage("Pegá un enlace HTTPS válido, sin credenciales.");
      return;
    }
    if (!title.trim() || title.trim().length > 200) {
      setMessage("Escribí un título de hasta 200 caracteres.");
      return;
    }
    setSaving(true);
    setMessage("");
    const result = await onCreate({
      url: url.trim(),
      title: title.trim(),
      note: note.trim(),
    }).catch(() => ({
      message:
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    }));
    setSaving(false);
    if ("message" in result) {
      setMessage(result.message);
      return;
    }
    setUrl("");
    setTitle("");
    setNote("");
    setMessage(
      `Agregamos «${result.name}». Guardá la reunión para conservarlo.`,
    );
  }
  return (
    <details className="enlaces-paste">
      <summary>+ Pegar un enlace</summary>
      <div className="editor-fields">
        <label className="field" htmlFor={ids[0]}>
          Enlace
          <input
            id={ids[0]}
            type="url"
            inputMode="url"
            maxLength={2048}
            placeholder="https://…"
            value={url}
            disabled={disabled || saving}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        <label className="field" htmlFor={ids[1]}>
          Título
          <input
            id={ids[1]}
            maxLength={200}
            placeholder="Ej.: Video de bienvenida"
            value={title}
            disabled={disabled || saving}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="field" htmlFor={ids[2]}>
          Nota (opcional)
          <input
            id={ids[2]}
            maxLength={500}
            placeholder="Ej.: Arrancar en el minuto 0:10"
            value={note}
            disabled={disabled || saving}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <Button type="button" disabled={disabled || saving} onClick={add}>
          {saving ? "Agregando…" : "Agregar"}
        </Button>
        <p className="muted">
          Se guarda también en el catálogo para reutilizarlo.
        </p>
        {message && (
          <p className="muted" role="status">
            {message}
          </p>
        )}
      </div>
    </details>
  );
}

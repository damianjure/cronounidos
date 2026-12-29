"use client";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { safeUrl, type CatalogItem } from "@/lib/editor/model";
import { showFieldError } from "@/lib/invalid-fields";
import type { FormResult } from "@/lib/ux-forms";

export type Preacher = { canSee: boolean; canHide: boolean };
export type MessageInput = {
  title: string;
  slidesUrl: string;
  preacherId: string;
  hidden: boolean;
};
export type NewMessageResult =
  | { added: { id: string; name: string } }
  | { message: string; savedId?: string };

// Same fields as the catalog form: whoever may not see the name sends neither
// the select (so the preacher is never cleared) nor the hide box.
export function messageForm(
  input: MessageInput,
  preacher: Preacher,
  savedId?: string,
) {
  const form = new FormData();
  form.set("kind", "messages");
  form.set("title", input.title);
  form.set("slidesUrl", input.slidesUrl);
  if (savedId) form.set("id", savedId);
  if (preacher.canSee) form.set("preacherPersonId", input.preacherId);
  if (preacher.canHide) {
    form.set("preacherHiddenControl", "1");
    if (input.hidden) form.set("preacherHidden", "on");
  }
  return form;
}

export const addedNotice = (name: string) =>
  `Agregamos «${name}». Guardá la reunión para conservarlo.`;

// A retry carries the saved id, so the message is updated, never duplicated.
export async function submitMessage(
  input: MessageInput,
  preacher: Preacher,
  savedId: string | undefined,
  save: (form: FormData) => Promise<FormResult>,
): Promise<NewMessageResult> {
  const result = await save(messageForm(input, preacher, savedId));
  const id = result.savedId ?? savedId;
  if (result.ok && id) return { added: { id, name: input.title } };
  return { message: result.message, savedId: id };
}

// «Nuevo mensaje»: title, preacher and slides, created without leaving the
// editor. Recursos › Contenidos stays the place to edit, delete and reuse.
export function NewMessage({
  disabled,
  people,
  preacher,
  notice,
  onCreate,
}: {
  disabled: boolean;
  people: CatalogItem[];
  preacher: Preacher;
  /** Under «Predicador»: what the person chosen there is not told. */
  notice?: (personId: string, nameHidden: boolean) => React.ReactNode;
  onCreate: (
    input: MessageInput,
    savedId: string | undefined,
  ) => Promise<NewMessageResult>;
}) {
  const ids = [useId(), useId(), useId()];
  const [title, setTitle] = useState("");
  const [preacherId, setPreacherId] = useState("");
  const [slidesUrl, setSlidesUrl] = useState("");
  const [hidden, setHidden] = useState(false);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const savedId = useRef<string | undefined>(undefined);
  const titleField = useRef<HTMLInputElement>(null);
  async function add() {
    if (!title.trim() || title.trim().length > 200) {
      setMessage("");
      if (titleField.current)
        showFieldError(
          titleField.current,
          "Escribí un título de hasta 200 caracteres.",
        );
      return;
    }
    if (slidesUrl.trim() && !safeUrl.safeParse(slidesUrl.trim()).success) {
      setMessage("Pegá un enlace HTTPS válido, sin credenciales.");
      return;
    }
    setSaving(true);
    setMessage("");
    const result = await onCreate(
      { title: title.trim(), slidesUrl: slidesUrl.trim(), preacherId, hidden },
      savedId.current,
    ).catch((): NewMessageResult => ({
      message:
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
      savedId: savedId.current,
    }));
    setSaving(false);
    if ("message" in result) {
      savedId.current = result.savedId;
      setMessage(result.message);
      return;
    }
    savedId.current = undefined;
    setTitle("");
    setPreacherId("");
    setSlidesUrl("");
    setHidden(false);
    setMessage(addedNotice(result.added.name));
  }
  const off = disabled || saving;
  return (
    <details className="enlaces-paste">
      <summary>+ Nuevo mensaje</summary>
      <div className="editor-fields">
        <label className="field" htmlFor={ids[0]}>
          Título
          <input
            ref={titleField}
            id={ids[0]}
            maxLength={200}
            value={title}
            disabled={off}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        {preacher.canSee && (
          <label className="field" htmlFor={ids[1]}>
            Predicador
            <select
              id={ids[1]}
              value={preacherId}
              disabled={off}
              onChange={(e) => setPreacherId(e.target.value)}
            >
              <option value="">Sin predicador</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {notice?.(preacherId, hidden)}
        <label className="field" htmlFor={ids[2]}>
          Diapositivas (Canva u otro enlace)
          <input
            id={ids[2]}
            type="url"
            inputMode="url"
            maxLength={2048}
            placeholder="https://www.canva.com/design/…"
            value={slidesUrl}
            disabled={off}
            onChange={(e) => setSlidesUrl(e.target.value)}
          />
        </label>
        {preacher.canHide && (
          <label className="check">
            <input
              type="checkbox"
              checked={hidden}
              disabled={off}
              onChange={(e) => setHidden(e.target.checked)}
            />{" "}
            Ocultar el nombre del predicador (se muestra «Predicador»)
          </label>
        )}
        <Button type="button" disabled={off} onClick={add}>
          {saving ? "Guardando…" : "Guardar mensaje"}
        </Button>
        <p className="muted">
          Se guarda también en Recursos › Contenidos para reutilizarlo.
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

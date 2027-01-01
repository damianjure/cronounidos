"use client";
import { useId, useState } from "react";
import { toast } from "sonner";
import { saveAgendaTemplate } from "@/app/(interno)/administracion/agenda/actions";
import { PublicAgendaFields } from "@/components/editor/public-agenda-fields";
import { Button } from "@/components/ui/button";
import {
  rememberedTemplate,
  type AgendaChoice,
} from "@/lib/editor/public-agenda";

/** What is shown every time a meeting is published; each one can change it. */
export function AgendaTemplateForm({
  orgId,
  saved,
  initial,
}: {
  orgId: string;
  saved: boolean;
  initial: AgendaChoice;
}) {
  const [choice, setChoice] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = useId();
  const detail = useId();
  async function save() {
    setBusy(true);
    setError("");
    const result = await saveAgendaTemplate(
      orgId,
      rememberedTemplate(null, choice),
    ).catch(() => ({
      ok: false,
      message: "No se guardó. Lo que elegiste sigue acá: reintentá.",
    }));
    setBusy(false);
    if (result.ok) toast.success(result.message);
    else setError(result.message);
  }
  return (
    <>
      <section className="panel">
        <label className="notice-option">
          <span>
            <strong id={name}>Publicar en la agenda</strong>
            <small id={detail}>Se puede cambiar en cada reunión.</small>
          </span>
          <input
            type="checkbox"
            role="switch"
            aria-labelledby={name}
            aria-describedby={detail}
            checked={choice.on}
            onChange={(e) => setChoice({ ...choice, on: e.target.checked })}
          />
        </label>
      </section>
      <section className="panel pubag-template">
        <h2>Qué se ve siempre</h2>
        <PublicAgendaFields choice={choice} onChange={setChoice} />
        <p className="muted">
          {saved
            ? "Una actividad que no está en esta lista queda oculta hasta que la elijas al publicar."
            : "Todavía no hay una plantilla: se usa desde que la guardes."}
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Button disabled={busy} onClick={() => void save()}>
          Guardar
        </Button>
      </section>
    </>
  );
}

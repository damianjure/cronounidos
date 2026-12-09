"use client";
import { RequiredLegend, RequiredMark } from "@/components/ui/required";
import { useActionState, useState } from "react";
import { submitFeedbackInline } from "@/app/(interno)/feedback/actions";
import { feedbackCategory, feedbackLabels } from "@/lib/feedback/model";
export function FeedbackForm({
  requestId,
  teams = [],
}: {
  requestId: string;
  teams?: { id: string; name: string }[];
}) {
  const [category, setCategory] = useState("");
  const [mentions, setMentions] = useState<string[]>([]);
  const toggle = (value: string) =>
    setMentions((m) =>
      m.includes(value) ? m.filter((x) => x !== value) : [...m, value],
    );
  const [comment, setComment] = useState("");
  const [state, action, pending] = useActionState(submitFeedbackInline, {
    message: "",
  });
  if (state.ok)
    return (
      <p role="status">
        Respuesta enviada. El comentario lo leen administración y vos y, si
        avisaste a un equipo o a su responsable, también ellos.
      </p>
    );
  return (
    <form
      action={action}
      className="feedback-form"
      onReset={(e) => e.preventDefault()}
    >
      <input type="hidden" name="requestId" value={requestId} />
      <RequiredLegend />
      <fieldset disabled={pending}>
        <legend>
          ¿Cómo salió la reunión?
          <RequiredMark />
        </legend>
        {feedbackCategory.options.map((value) => (
          <label key={value} className="feedback-choice">
            <input
              type="radio"
              name="category"
              value={value}
              checked={category === value}
              onChange={() => setCategory(value)}
              required
            />
            {feedbackLabels[value]}
          </label>
        ))}
      </fieldset>
      <label htmlFor={`comment-${requestId}`}>
        Comentario opcional (máximo 500 caracteres)
      </label>
      <textarea
        id={`comment-${requestId}`}
        name="comment"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={500}
        rows={4}
        readOnly={pending}
        aria-describedby={`privacy-${requestId}`}
      />
      {teams.length > 0 && (
        <fieldset disabled={pending}>
          <legend>Avisar al equipo o a su responsable (opcional)</legend>
          <p className="muted">
            Quien elijas podrá leer todo tu envío. Si no elegís a nadie, solo lo
            leen administración y vos.
          </p>
          {teams.map((t) => (
            <div key={t.id}>
              {(["team", "responsible"] as const).map((kind) => {
                const value = `${kind}:${t.id}`;
                return (
                  <label key={kind} className="feedback-choice">
                    <input
                      type="checkbox"
                      name="mention"
                      value={value}
                      checked={mentions.includes(value)}
                      onChange={() => toggle(value)}
                    />
                    {kind === "team"
                      ? `${t.name} (quienes trabajaron en la reunión)`
                      : `Responsable de ${t.name}`}
                  </label>
                );
              })}
            </div>
          ))}
        </fieldset>
      )}
      <p id={`privacy-${requestId}`} className="muted">
        No incluyas contraseñas ni datos sensibles de otras personas. El
        borrador permanece solo mientras esta página siga abierta.
      </p>
      {state.message && <p role="alert">{state.message}</p>}
      <button
        className="button button-primary"
        type="submit"
        disabled={pending}
      >
        {pending ? "Enviando…" : "Enviar feedback"}
      </button>
    </form>
  );
}

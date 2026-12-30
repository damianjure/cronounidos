import { KeepForm } from "@/components/keep-form";
import Link from "next/link";
import { answerRequest } from "@/app/(interno)/pedidos/actions";
import { shortDayLabel } from "@/lib/home-emphasis";
import { DateTile } from "@/components/date-tile";
import { StatusPill } from "@/components/status-pill";
import { SubmitButton } from "@/components/submit-button";
import { asksMe, type RequestFolder } from "@/lib/entre-equipos";
import type { requestList } from "@/lib/music/repertoire";

/**
 * One request with its answer form: the card of «Pedidos», also drawn in the
 * Bandeja so a request is answered the same way in both places. Put it inside
 * a `<ul className="request-cards">`.
 */
export function RequestItem({
  request: r,
  folder,
}: {
  request: ReturnType<typeof requestList.parse>[number];
  folder: RequestFolder;
}) {
  return (
    <li
      className="request-item"
      id={`pedido-${r.id}`}
      data-attention={asksMe(r) || undefined}
    >
      <div className="request-item-meta">
        <DateTile date={r.date} />
        {r.state === "answered" ? (
          <StatusPill tone="ok" icon="check">
            Resuelto
          </StatusPill>
        ) : folder === "me-piden" ? (
          <StatusPill tone="warn" icon="clock">
            Esperando
          </StatusPill>
        ) : (
          <StatusPill tone="neutral" icon="clock">
            Sin respuesta
          </StatusPill>
        )}
      </div>
      <span className="request-item-text">
        <small>
          {folder !== "me-piden"
            ? "A "
            : r.sender && !r.mine
              ? `De ${r.sender} para `
              : "Para "}
          {r.to}
          {` · ${r.meetingTitle} · ${shortDayLabel(r.date)}`}
        </small>
        <strong>{r.body}</strong>
      </span>
      {r.answer && (
        <div className="quote-block">
          {r.state === "answered" && r.answeredBy ? (
            <p className="quote-block-author">{r.answeredBy} respondió</p>
          ) : null}
          <p>{r.answer}</p>
        </div>
      )}
      {asksMe(r) && r.aboutPost && (
        <Link
          className="button button-outline"
          href={`/cronograma/${r.meetingId}/personas`}
        >
          Elegir quién
        </Link>
      )}
      {asksMe(r) && (
        <KeepForm action={answerRequest} className="stack">
          <input type="hidden" name="requestId" value={r.id} />
          <label className="field">
            Escribí tu respuesta
            <textarea name="text" required rows={3} maxLength={2000} />
          </label>
          <SubmitButton variant="outline">Responder</SubmitButton>
        </KeepForm>
      )}
    </li>
  );
}

"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/ux-forms";
import type { DayOffer } from "@/lib/worship/day";

/**
 * Why nothing opened. «No se creó» is only said when it is certain (boceto J,
 * 13/12/2026).
 */
export function CreationProblem({ state }: { state: FormResult }) {
  if (!state.message) return null;
  const retry = state.fieldErrors?.retry;
  if (!retry)
    return (
      <p className="form-message error" role="alert" tabIndex={-1}>
        {state.message}
      </p>
    );
  return (
    <div className="notice error" role="alert" tabIndex={-1}>
      <strong>
        {retry === "unconfirmed"
          ? "No pudimos confirmar la reunión"
          : "No se creó la reunión"}
      </strong>
      <p>{state.message}</p>
    </div>
  );
}

/** The usual meeting already has one that day: see it or create another. */
export function DuplicateChoice({
  id,
  pending,
}: {
  id?: string;
  pending: boolean;
}) {
  if (!id) return null;
  return (
    <fieldset className="field">
      <legend>Posible reunión duplicada</legend>
      <Link className="button button-outline" href={`/cronograma/${id}`}>
        Ver reunión existente
      </Link>
      <Button
        name="forceDuplicate"
        value="yes"
        variant="outline"
        disabled={pending}
      >
        Crear otra reunión
      </Button>
      <Link className="button button-ghost" href="/cronograma">
        Cancelar
      </Link>
      <small>Las respuestas ya vinculadas siguen con la primera reunión.</small>
    </fieldset>
  );
}

/** What «Crear igual» confirms, with a link to the meeting already there. */
export function WarningChoice({
  fieldErrors,
  pending,
}: {
  fieldErrors?: Record<string, string>;
  pending: boolean;
}) {
  if (!fieldErrors?.overlap) return null;
  return (
    <div className="field">
      {fieldErrors.see && (
        <Link
          className="button button-outline"
          href={`/cronograma/${fieldErrors.see}`}
        >
          Ver
        </Link>
      )}
      <label>
        <input type="checkbox" name="ack" value="yes" disabled={pending} />{" "}
        Crear igual
      </label>
    </div>
  );
}

/** Deadlines of the template already in the past: what to do with them. */
export function PastDueChoice({
  fieldErrors,
  pending,
}: {
  fieldErrors?: Record<string, string>;
  pending: boolean;
}) {
  if (!fieldErrors?.pastDue) return null;
  return (
    <fieldset className="field">
      <legend>Plazos de la plantilla que ya pasaron</legend>
      <label>
        <input
          type="radio"
          name="pastDue"
          value="none"
          defaultChecked
          disabled={pending}
        />{" "}
        Sin plazo
      </label>
      <label>
        <input type="radio" name="pastDue" value="date" disabled={pending} />{" "}
        Usar esta fecha límite para todas
      </label>
      <input
        type="date"
        name="pastDueDate"
        aria-label="Nueva fecha límite"
        disabled={pending}
      />
    </fieldset>
  );
}

/**
 * Alabanza (S7) · el aviso del día en «Nueva reunión»: el borrador de Alabanza
 * que Música dejó (para retomarlo), el programa ya armado o el borrador de
 * Coordinación. Se abre en el editor de esa reunión, así que retomar es navegar
 * y no crear: el alta de abajo queda intacta para quien igual quiera una nueva.
 */
export function DayProgramNotice({ offer }: { offer: DayOffer | null }) {
  if (!offer) return null;
  return (
    <div className="notice same-day" role="status" data-day-offer={offer.kind}>
      <strong>{offer.heading}</strong>
      <p>«{offer.title}»</p>
      <p>{offer.hint}</p>
      <div className="same-day-actions">
        <Link className="button button-outline" href={offer.href}>
          {offer.action}
        </Link>
      </div>
    </div>
  );
}

"use client";
import { startTransition, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { SheetDialog } from "@/components/account-sheet";
import { KeepForm } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import {
  participationLabel,
  participationState,
  type Attendance,
} from "@/lib/cierre-participation";
import {
  setCierreParticipation,
  setNonTeamParticipation,
} from "@/app/(interno)/cronograma/[id]/cierre/attendance-actions";

const correctionDate = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});

function History({ row }: { row: Attendance }) {
  if (!row.history.length) return null;
  return (
    <details className="page-help">
      <summary>Historial</summary>
      <ul className="member-list">
        {row.history.map((entry, index) => {
          const date = new Date(entry.at);
          return (
            <li key={`${entry.at}-${index}`}>
              <time dateTime={entry.at}>
                {Number.isFinite(+date)
                  ? correctionDate.format(date)
                  : entry.at}
              </time>
              {entry.by && ` · ${entry.by}`} ·{" "}
              {entry.from && `${participationLabel[entry.from]} → `}
              {participationLabel[entry.to]}
              {entry.note && <p>{entry.note}</p>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/**
 * One person per row, with what is recorded for them; the form opens in a
 * sheet, so a long team is not a page of open forms and saving keeps the place.
 */
export function AttendanceRow({
  row,
  lead,
  target,
}: {
  row: Attendance;
  /** Their post or kind, shown before the recorded state. */
  lead?: string;
  /** Hidden fields that say who is being recorded. */
  target: Record<string, string> & { kind?: "participant" | "guest" };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saved, setSaved] = useState(false);
  const action = target.kind ? setNonTeamParticipation : setCierreParticipation;
  const id = target.personId ?? target.attendeeId;
  return (
    <li className="tap-row">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setSaved(false);
          dialog.current?.showModal();
        }}
      >
        <span className="tap-row-text">
          <strong>{row.name}</strong>
          <small>
            {lead && `${lead} · `}
            {participationLabel[row.effective]}
          </small>
        </span>
        {saved && (
          <span className="muted" role="status">
            Guardado
          </span>
        )}
        <ChevronRight size={18} aria-hidden="true" className="tap-row-arrow" />
      </button>
      <SheetDialog
        id={`asistencia-${target.teamId ?? target.kind}-${id}`}
        title={row.name}
        dialogRef={dialog}
      >
        <KeepForm
          // A select keeps what it was mounted with: remount on new data, or
          // reopening would offer (and save back) the previous state.
          key={`${row.state}-${row.note}`}
          className="stack"
          action={async (form) => {
            const result = await action(form);
            if (!result.message) {
              // In the transition, so «Guardado» appears with the new state.
              startTransition(() => setSaved(true));
              dialog.current?.close();
            }
            return result;
          }}
        >
          {Object.entries(target).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <label className="field">
            Estado
            <select
              name="state"
              defaultValue={
                row.state ??
                (row.effective === "unconfirmed" ? "worked" : row.effective)
              }
            >
              {participationState.options.map((state) => (
                <option key={state} value={state}>
                  {participationLabel[state]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Nota (opcional)
            <input name="note" maxLength={200} defaultValue={row.note ?? ""} />
          </label>
          <SubmitButton>Guardar</SubmitButton>
        </KeepForm>
        {row.state && row.setBy && (
          <p className="muted">Corregido por {row.setBy}.</p>
        )}
        <History row={row} />
      </SheetDialog>
    </li>
  );
}

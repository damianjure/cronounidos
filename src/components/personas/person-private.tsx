import type { ReactNode } from "react";
import { UserX } from "lucide-react";
import { InvitationActions } from "@/components/directory/access-forms";
import {
  PersonSheetRows,
  type SheetRow,
} from "@/components/directory/person-sheet-rows";
import { EmptyState } from "@/components/empty-state";
import {
  PersonBirthdayForm,
  PersonNoteForm,
} from "@/components/personas/person-private-forms";
import type { PersonInvitationLine } from "@/lib/person-invitation";
import { formatBirthday, type PersonPrivate } from "@/lib/person-private";

/**
 * Birthday and internal note, for Admin, the Coordinador and the Responsable of
 * the person's team. `null` = the read failed: it says so and offers no form,
 * because saving over something that was not seen would erase it.
 */
export function PersonPrivateBlock({
  personId,
  firstName,
  data,
}: {
  personId: string;
  firstName: string;
  data: PersonPrivate | null;
}) {
  const title = data?.own ? "Cumpleaños" : "Cumpleaños y nota";
  if (!data)
    return (
      <section className="panel personas-block" aria-label={title}>
        <h2>{title}</h2>
        <p className="notice" role="status">
          No se pudieron cargar. Recargá la página para verlos o cambiarlos.
        </p>
      </section>
    );
  const rows: SheetRow[] = [];
  if (!data.birthdayFromAccount)
    rows.push({
      id: "cumpleanos",
      label: "Editar cumpleaños",
      title: "Editar cumpleaños",
      content: (
        <PersonBirthdayForm personId={personId} birthday={data.birthday} />
      ),
    });
  if (!data.own)
    rows.push({
      id: "nota",
      label: "Editar nota interna",
      title: "Editar nota interna",
      content: <PersonNoteForm personId={personId} note={data.note} />,
    });
  return (
    <section className="panel personas-block" aria-label={title}>
      <h2>{title}</h2>
      <dl className="facts">
        <dt>Cumpleaños</dt>
        <dd>
          {data.birthday ? formatBirthday(data.birthday) : "Sin cargar"}
          {data.birthdayFromAccount && (
            <span className="muted">
              {" · "}
              {data.own ? "Lo cargaste vos" : `Lo cargó ${firstName}`}
            </span>
          )}
        </dd>
        {!data.own && (
          <>
            <dt>Nota interna</dt>
            <dd className="break-words whitespace-pre-line">
              {data.note ?? "Sin nota"}
            </dd>
          </>
        )}
      </dl>
      {rows.length > 0 && <PersonSheetRows rows={rows} />}
    </section>
  );
}

/** «Acceso» of a person without account: where their invitation stands. */
export function PersonWithoutAccount({
  line,
  children,
}: {
  /** `null` = the state could not be read. */
  line: PersonInvitationLine | null;
  children?: ReactNode;
}) {
  return (
    <section className="panel personas-block" aria-label="Acceso">
      <h2>Acceso</h2>
      {line?.invited ? (
        <p>{line.text}</p>
      ) : (
        <EmptyState
          title="Todavía sin cuenta"
          hint={line ? undefined : "No se pudo consultar su invitación."}
          icon={<UserX size={26} />}
        />
      )}
      {line?.manage && <InvitationActions id={line.manage} />}
      {children}
    </section>
  );
}

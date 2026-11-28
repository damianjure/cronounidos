// Alabanza (S7) · «Si ese día no hay programa». Música deja un borrador con la
// actividad Alabanza ya puesta (`create_worship_draft_program`) y, cuando
// Coordinación arma ese día, la pantalla de «Nueva reunión» lo ofrece en vez de
// crear otra reunión. Esta es la decisión, sin base ni React: la pantalla la
// resuelve con la fecha que el formulario ya tiene.
//
// Nada se ofrece «por el título» (S2): el borrador de Alabanza se reconoce por
// el tipo guardado del bloque (`block_types.kind = 'worship'`), que llega acá
// como `worshipBlock`. Y solo se retoma lo que de verdad es un borrador de
// Alabanza: un borrador de Coordinación, una reunión publicada, una en vivo o
// un ensayo nunca se anuncian como «Retomar ese borrador».

/** Las filas de `meetings` que la lectura del día trae, tal cual. */
export type DayMeetingRow = {
  id: string;
  title: string;
  status: string;
  published_revision_id: string | null;
  draft_revision_id: string | null;
  owner_team_id: string | null;
  meeting_type_id: string | null;
};

/** La reunión del día ya decidida: qué es y qué revisión manda. */
export type DayProgramRow = {
  id: string;
  title: string;
  status: string;
  publishedRevisionId: string | null;
  draftRevisionId: string | null;
  ownerTeamId: string | null;
  meetingTypeId: string | null;
  /** La sesión en vivo ya empezó: el día está en marcha. */
  live: boolean;
  /** La revisión vigente lleva un bloque del tipo propio de Alabanza. */
  worshipBlock: boolean;
};

/** Los tres avisos posibles: retomar el borrador de Alabanza, abrir un programa
 *  ya armado, o abrir otro borrador que no es de Alabanza. */
export type DayOfferKind = "worship-draft" | "scheduled" | "other-draft";

export type DayOffer = {
  kind: DayOfferKind;
  meetingId: string;
  title: string;
  heading: string;
  action: string;
  hint: string;
  /** El editor que ya existe: retomar es abrir esa reunión, no crear otra. */
  href: string;
};

/** La revisión vigente, con el mismo criterio que el editor y la función de
 *  creación: el borrador si lo hay y, si no, la publicada. */
function currentRevision(row: DayMeetingRow) {
  return row.draft_revision_id ?? row.published_revision_id;
}

/**
 * Arma el día con lo que la lectura trajo. `worshipRevisionIds` son las
 * revisiones que llevan el bloque del tipo Alabanza; `liveMeetingIds`, las que
 * ya tienen sesión en vivo. Nada se inventa: lo que no vino, no está.
 */
export function buildDayPrograms(input: {
  meetings: DayMeetingRow[];
  worshipRevisionIds?: string[];
  liveMeetingIds?: string[];
}): DayProgramRow[] {
  const worship = new Set(input.worshipRevisionIds ?? []);
  const live = new Set(input.liveMeetingIds ?? []);
  return input.meetings.map((row) => {
    const revision = currentRevision(row);
    return {
      id: row.id,
      title: row.title,
      status: row.status,
      publishedRevisionId: row.published_revision_id,
      draftRevisionId: row.draft_revision_id,
      ownerTeamId: row.owner_team_id,
      meetingTypeId: row.meeting_type_id,
      live: live.has(row.id),
      worshipBlock: revision !== null && worship.has(revision),
    };
  });
}

/** Un borrador de verdad: sin publicar, sin sesión en vivo y sin equipo dueño
 *  (un ensayo es privado y no arma el día). */
function editableDraft(row: DayProgramRow) {
  return (
    row.status === "draft" &&
    !row.publishedRevisionId &&
    !row.live &&
    !row.ownerTeamId
  );
}

/** El tipo elegido manda cuando ya hay uno: un borrador de Alabanza de otro
 *  tipo es otro día para quien está armando este. */
function sameType(row: DayProgramRow, chosenTypeId: string | null) {
  return !chosenTypeId || row.meetingTypeId === chosenTypeId;
}

/**
 * Qué ofrecerle a quien está por crear la reunión de ese día, o nada. Prioridad:
 * (1) el borrador de Alabanza —es el caso del pedido: no queden dos—, (2) un
 * programa ya armado (publicado o en vivo) del día, (3) otro borrador, que se
 * abre pero no se retoma como Alabanza.
 */
export function dayOffer(
  programs: DayProgramRow[],
  chosenTypeId: string | null = null,
): DayOffer | null {
  const day = programs.filter(
    (row) => row.status !== "cancelled" && !row.ownerTeamId,
  );
  const offer = (kind: DayOfferKind, row: DayProgramRow): DayOffer => ({
    kind,
    meetingId: row.id,
    title: row.title,
    heading: OFFER_TEXT[kind].heading,
    action: OFFER_TEXT[kind].action,
    hint: OFFER_TEXT[kind].hint,
    href: `/cronograma/${row.id}`,
  });
  const worshipDraft = day.find(
    (row) =>
      editableDraft(row) && row.worshipBlock && sameType(row, chosenTypeId),
  );
  if (worshipDraft) return offer("worship-draft", worshipDraft);
  const scheduled = day.find((row) => !editableDraft(row));
  if (scheduled) return offer("scheduled", scheduled);
  const draft = day.find(editableDraft);
  if (draft) return offer("other-draft", draft);
  return null;
}

const OFFER_TEXT: Record<
  DayOfferKind,
  { heading: string; action: string; hint: string }
> = {
  "worship-draft": {
    heading: "Ya hay un borrador de Alabanza para ese día",
    action: "Retomar ese borrador",
    hint: "Se abre en el editor de la reunión, sin crear otra. Si preferís una reunión nueva, seguí con «Crear borrador».",
  },
  scheduled: {
    heading: "Ese día ya tiene programa",
    action: "Abrir ese programa",
    hint: "Se abre en el editor para revisarlo o ajustarlo. Si igual querés otra reunión, seguí con «Crear borrador».",
  },
  "other-draft": {
    heading: "Ese día ya tiene un borrador",
    action: "Abrir ese borrador",
    hint: "No es un borrador de Alabanza: se abre en el editor y no se retoma como Alabanza.",
  },
};

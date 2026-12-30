import { isPendingCard, type ConfirmMeeting } from "./respuestas";

/**
 * «Responder» of the Bandeja: one ordered list of what waits for the person's
 * word. Pure: it takes what the readers returned and says what kind of thing
 * each one is, its meeting date and a stable key. Each kind is drawn by the
 * component that already answers it; nothing here changes data or permissions.
 */
export const BANDEJA_KINDS = [
  "vivo",
  "turno",
  "reemplazo",
  "disponibilidad",
  "invitacion",
  "ensayo",
  "responsable",
  "pedido",
  "feedback",
  "aprobar",
  "devuelto",
  "persona",
  "cuenta",
  "revision",
  "puesto",
  "cambio",
] as const;
type BandejaKind = (typeof BANDEJA_KINDS)[number];

export type BandejaItem = {
  kind: BandejaKind;
  /** The meeting's `YYYY-MM-DD`, or null when the thing has no meeting date. */
  date: string | null;
  key: string;
};

/** What the loader read; a missing (failed) source is just an empty one. */
export type BandejaInput = {
  meetings?: ConfirmMeeting[];
  proposals?: { id: string }[];
  availability?: { team_id: string; date: string }[];
  asks?: { meeting_id: string; date: string }[];
  offers?: { id: string }[];
  rehearsals?: { invitation_id: string; date: string }[];
  responsible?: { id: string }[];
  requests?: { id: string; date: string }[];
  feedback?: { id: string }[];
  reviews?: { meetingId: string; date: string }[];
  returned?: { meetingId: string; date: string | null }[];
  people?: { id: string }[];
  accounts?: { userId: string }[];
  accountReviews?: { userId: string }[];
  gaps?: { meetingId: string; teamId: string; date: string }[];
  stepDowns?: { id: string }[];
  swaps?: { notice: { id: string }; date: string | null }[];
};

const item = (
  kind: BandejaKind,
  key: string,
  date: string | null = null,
): BandejaItem => ({ kind, date, key: `${kind}-${key}` });

/** What a running meeting needs now, then meeting-dated things (nearest to farthest), then the rest in table order. */
export function bandejaList(input: BandejaInput): BandejaItem[] {
  const all: BandejaItem[] = [
    ...(input.meetings ?? [])
      .filter(isPendingCard)
      .map((m) => item("turno", m.meetingId, m.date)),
    ...(input.proposals ?? []).map((p) => item("reemplazo", p.id)),
    ...(input.availability ?? []).map((r) =>
      item("disponibilidad", `${r.team_id}-${r.date}`, r.date),
    ),
    ...(input.asks ?? []).map((a) =>
      item("disponibilidad", a.meeting_id, a.date),
    ),
    ...(input.offers ?? []).map((o) => item("invitacion", o.id)),
    ...(input.rehearsals ?? []).map((r) =>
      item("ensayo", r.invitation_id, r.date),
    ),
    ...(input.responsible ?? []).map((p) => item("responsable", p.id)),
    ...(input.requests ?? []).map((r) => item("pedido", r.id, r.date)),
    ...(input.feedback ?? []).map((f) => item("feedback", f.id)),
    ...(input.reviews ?? []).map((r) => item("aprobar", r.meetingId, r.date)),
    ...(input.returned ?? []).map((r) => item("devuelto", r.meetingId, r.date)),
    ...(input.people ?? []).map((p) => item("persona", p.id)),
    ...(input.accounts ?? []).map((a) => item("cuenta", a.userId)),
    ...(input.accountReviews ?? []).map((a) => item("revision", a.userId)),
    ...(input.gaps ?? []).map((g) =>
      item("puesto", `${g.meetingId}-${g.teamId}`, g.date),
    ),
    ...(input.swaps ?? []).map((w) => item("cambio", w.notice.id, w.date)),
  ];
  const dated = all
    .filter((i) => i.date)
    .sort((a, b) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : 0));
  const live = (input.stepDowns ?? []).map((s) => item("vivo", s.id));
  return [...live, ...dated, ...all.filter((i) => !i.date)];
}

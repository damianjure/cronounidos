import type { AddRow } from "@/lib/add-person";

/** Someone of the team without an account, to be invited in one go. */
export type Invitee = {
  id: string;
  name: string;
  /** The email on their record, if this account may see it. */
  email: string | null;
  /** The database lets this account give them a link. */
  link: boolean;
};

/** Only who is on the team and has neither account, invitation nor live link. */
export function invitees(
  rows: AddRow[],
  known: {
    emails: Map<string, string>;
    linkable: Set<string>;
    linked: Set<string>;
  },
): Invitee[] {
  return rows.flatMap((row) =>
    row.person &&
    row.inTeam &&
    !row.account &&
    row.action === "invite" &&
    !known.linked.has(row.person)
      ? [
          {
            id: row.person,
            name: row.name,
            email: known.emails.get(row.person) ?? null,
            link: known.linkable.has(row.person),
          },
        ]
      : [],
  );
}

export const sortInvitees = (people: Invitee[]) => ({
  byEmail: people.filter((p) => p.email),
  byLink: people.filter((p) => !p.email && p.link),
  /** Without an email and without permission to give them a link. */
  needEmail: people.filter((p) => !p.email && !p.link),
});

const names = new Intl.ListFormat("es", { type: "conjunction" });
export const namesList = (list: string[]) => names.format(list);

/** What the screen says once the emails went out. */
export function sendSummary(n: {
  sent: number;
  /** Already had an account: they find the access inside, without an email. */
  existing: number;
  failed: number;
  /** Links still to share. */
  links: number;
}) {
  const links =
    n.links === 0
      ? ""
      : `Falta compartir ${n.links === 1 ? "1 enlace" : `${n.links} enlaces`}`;
  const emails = n.sent + n.existing + n.failed > 0;
  const title = emails
    ? n.sent === 0
      ? n.failed
        ? "No se envió ningún correo"
        : "Invitaciones listas"
      : n.sent === 1
        ? "Se envió 1 correo"
        : `Se enviaron ${n.sent} correos`
    : links || "Enlaces compartidos";
  return {
    title,
    details: [
      emails && links && `${links}.`,
      n.existing === 1 &&
        "1 persona ya tenía cuenta: ve el acceso cuando entre.",
      n.existing > 1 &&
        `${n.existing} personas ya tenían cuenta: ven el acceso cuando entren.`,
      n.failed === 1 && "1 persona quedó sin invitar.",
      n.failed > 1 && `${n.failed} personas quedaron sin invitar.`,
    ].filter((line): line is string => Boolean(line)),
  };
}

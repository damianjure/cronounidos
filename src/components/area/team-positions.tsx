import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { StatusPill } from "@/components/status-pill";
import { initials } from "@/lib/avatar";
import { answerChip } from "@/lib/status-chip";
import { staffing } from "@/lib/staffing/model";
import { teamPositions } from "@/lib/staffing/team-positions";

type Client = {
  rpc: (
    fn: "get_meeting_staffing",
    args: { p_meeting: string },
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/**
 * «Puestos 3/5» in Mi equipo (UI celular, 24/11/2026): who holds each post of
 * this team in the meeting and how they answered. Assigning is not repeated
 * here: «Asignar» opens the meeting's Personas screen at that post (its team open), which reads
 * with the same permission (assign + read_people on the team), so whoever sees
 * this card can also use the link. Nothing is drawn when the person cannot
 * staff the team or the team has no posts in this meeting.
 */
export async function TeamPositions({
  client,
  meeting,
  team,
}: {
  client: Client;
  meeting: string;
  team: string;
}) {
  const { data, error } = await client.rpc("get_meeting_staffing", {
    p_meeting: meeting,
  });
  if (error && /forbidden/i.test(error.message)) return null;
  const parsed = error ? null : staffing.safeParse(data);
  if (!parsed?.success)
    return (
      <section className="panel">
        <p className="notice error" role="alert">
          No pudimos cargar los puestos. Probá de nuevo en un rato.
        </p>
      </section>
    );
  const card = teamPositions(parsed.data, team);
  if (!card) return null;
  const href = (position: string) =>
    `/cronograma/${meeting}/personas?equipo=${team}#puesto-${position}`;
  return (
    <section className="panel" aria-labelledby="positions-title">
      <h2 id="positions-title">
        Puestos{" "}
        <span
          className="pill"
          data-tone="neutral"
          aria-label={`${card.confirmed} de ${card.total} confirmados`}
        >
          {card.confirmed}/{card.total}
        </span>
      </h2>
      <ul className="member-list team-positions">
        {card.rows.map((row) => {
          const chip = row.status ? answerChip(row.status) : null;
          return (
            <li key={row.id}>
              <Avatar
                initials={
                  row.personName ? initials("", "", row.personName) : "··"
                }
                size="sm"
              />
              <span>
                <strong>{row.personName ?? "Sin asignar"}</strong>
                <small>
                  {" "}
                  · {row.role}
                  {row.optional ? " (opcional)" : ""}
                </small>
              </span>
              {chip && (
                <StatusPill
                  tone={chip.tone === "warn" ? "neutral" : chip.tone}
                  icon={chip.icon}
                >
                  {chip.label}
                </StatusPill>
              )}
              {row.needsSomeone && !card.closed && (
                <Link className="button button-outline" href={href(row.id)}>
                  {row.personName ? "Reemplazar" : "Asignar"}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

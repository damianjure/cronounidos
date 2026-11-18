import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { shortDateLabel } from "@/lib/date-label";
import {
  groupByMonth,
  withMissing,
  type MeetingContents,
} from "@/lib/contents/by-meeting";

const STATUS: Record<string, string> = {
  published: "Publicada",
  draft: "Borrador",
};

function Meeting({
  meeting,
  compact,
}: {
  meeting: MeetingContents;
  compact: boolean;
}) {
  const linked = meeting.blocks.filter((b) => b.links.length > 0);
  return (
    <li className="panel enlaces-meeting">
      <p className="enlaces-meeting-head">
        <span className="enlaces-date">{shortDateLabel(meeting.date)}</span>
        <Link href={`/cronograma/${meeting.id}`}>{meeting.title}</Link>
        {!compact && (
          <span className="enlaces-pill">
            {STATUS[meeting.status] ?? "Borrador"}
          </span>
        )}
      </p>
      <p className="muted">
        {[
          meeting.series ? `Serie ${meeting.series}` : null,
          meeting.message
            ? `Mensaje ${meeting.message.preacher ?? meeting.message.title}`
            : null,
          `${meeting.songs} ${meeting.songs === 1 ? "canción" : "canciones"}`,
          `${meeting.announcements} ${meeting.announcements === 1 ? "anuncio" : "anuncios"}`,
          compact
            ? null
            : `${meeting.resources} ${meeting.resources === 1 ? "recurso" : "recursos"}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {meeting.message?.slidesUrl && (
        <p>
          <a
            href={meeting.message.slidesUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Diapositivas del mensaje ↗
          </a>
        </p>
      )}
      {!compact && meeting.missing.length > 0 && (
        <p className="enlaces-missing" role="status">
          {meeting.missing.join(" · ")}
        </p>
      )}
      {!compact && (
        <>
          {linked.length > 0 && (
            <ul className="enlaces-blocks">
              {linked.map((block, index) => (
                <li key={`${block.name}-${index}`}>
                  <strong>{block.name}</strong>{" "}
                  {block.links.map((l) => l.title).join(" · ")}
                </li>
              ))}
            </ul>
          )}
          {linked.length === 0 && meeting.blocks.length > 0 && (
            <p className="muted">Sin enlace</p>
          )}
          <p className="page-links">
            <Link href={`/repertorio/${meeting.id}`}>Canciones →</Link>
          </p>
        </>
      )}
    </li>
  );
}

export function ContentsByMeeting({
  upcoming,
  past,
  period,
  onlyMissing,
}: {
  upcoming: MeetingContents[];
  past: MeetingContents[];
  period: "proximas" | "pasadas";
  onlyMissing: boolean;
}) {
  const base = "/cronograma/contenidos?vista=reunion";
  const missingCount = withMissing(upcoming).length;
  const shown =
    period === "pasadas"
      ? past
      : onlyMissing
        ? withMissing(upcoming)
        : upcoming;
  return (
    <section aria-label="Contenidos por reunión">
      <nav className="enlaces-tabs" aria-label="Período">
        <Link
          href={`${base}&periodo=proximas`}
          aria-current={period === "proximas" ? "page" : undefined}
        >
          Próximas
        </Link>
        <Link
          href={`${base}&periodo=pasadas`}
          aria-current={period === "pasadas" ? "page" : undefined}
        >
          Pasadas
        </Link>
      </nav>
      {period === "proximas" && (
        // A <nav>, not a <p>: links outside a nav get the global action-link
        // colour, which made the current filter's text the same as its fill.
        <nav className="enlaces-filter" aria-label="Filtro">
          <Link
            href={`${base}&periodo=proximas`}
            aria-current={!onlyMissing ? "true" : undefined}
          >
            Todas
          </Link>
          <Link
            href={`${base}&periodo=proximas&filtro=faltantes`}
            aria-current={onlyMissing ? "true" : undefined}
          >
            Con faltantes ({missingCount})
          </Link>
        </nav>
      )}
      {period === "pasadas"
        ? groupByMonth(shown).map((group) => (
            <div key={group.label}>
              <h2 className="enlaces-month">{group.label}</h2>
              <ul className="stack enlaces-list">
                {group.items.map((m) => (
                  <Meeting key={m.id} meeting={m} compact />
                ))}
              </ul>
            </div>
          ))
        : shown.length > 0 && (
            <ul className="stack enlaces-list">
              {shown.map((m) => (
                <Meeting key={m.id} meeting={m} compact={false} />
              ))}
            </ul>
          )}
      {shown.length === 0 && (
        <EmptyState
          title={
            onlyMissing && period === "proximas"
              ? "Está todo controlado"
              : period === "pasadas"
                ? "Todavía no hay reuniones pasadas"
                : "No hay reuniones próximas"
          }
          hint={
            onlyMissing && period === "proximas"
              ? "Ninguna reunión próxima tiene faltantes."
              : "Cuando haya una, vas a ver acá qué usa."
          }
        />
      )}
    </section>
  );
}

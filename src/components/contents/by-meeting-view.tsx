import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { shortDayLabel } from "@/lib/home-emphasis";
import { DateTile } from "@/components/date-tile";
import { StatusPill } from "@/components/status-pill";
import {
  groupByMonth,
  withMissing,
  type MeetingContents,
} from "@/lib/contents/by-meeting";
import { TapList, TapRow } from "@/components/tap-row";

const STATUS: Record<string, string> = {
  published: "Publicada",
  draft: "Borrador",
  finished: "Finalizada",
};

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

// Checklist of the wireframe: what is there (✓), what is missing (○, yellow)
// and what only informs (·). The marks are text, so color never goes alone.
function Checklist({ meeting }: { meeting: MeetingContents }) {
  return (
    <ul className="content-check" aria-label="Qué tiene cargado">
      {meeting.message && (
        <li data-state="ok">
          <span aria-hidden="true">✓</span> Mensaje
          {meeting.message.preacher || meeting.message.title
            ? ` · ${meeting.message.preacher ?? meeting.message.title}`
            : ""}
        </li>
      )}
      {meeting.missing.map((reason) => (
        <li key={reason} data-state="missing">
          <span aria-hidden="true">○</span> {reason}
        </li>
      ))}
      {/* Without access, the line below says how many there are. */}
      {meeting.songs > 0 && meeting.opensSetlist !== false && (
        <li data-state="ok">
          <span aria-hidden="true">✓</span> Canciones ({meeting.songs})
        </li>
      )}
      <li data-state="info">
        <span aria-hidden="true">·</span> Anuncios ({meeting.announcements})
      </li>
      <li data-state="info">
        <span aria-hidden="true">·</span> Recursos ({meeting.resources})
        (opcional)
      </li>
    </ul>
  );
}

/** Something is loaded; a series alone is not content. */
const hasContents = (m: MeetingContents) =>
  Boolean(m.message) || m.songs + m.announcements + m.resources > 0;

function Meeting({
  meeting,
  compact,
}: {
  meeting: MeetingContents;
  compact: boolean;
}) {
  const linked = meeting.blocks.filter((b) => b.links.length > 0);
  const status = STATUS[meeting.status];
  return (
    <li className="panel enlaces-meeting">
      <div className="content-head">
        <DateTile date={meeting.date} countdown={!compact} />
        <span className="content-head-text">
          <Link href={`/cronograma/${meeting.id}`}>{meeting.title}</Link>
          <small>
            {shortDayLabel(meeting.date)}
            {status && ` · ${status}`}
          </small>
        </span>
        {!compact &&
          (meeting.missing.length ? (
            <StatusPill tone="warn" icon="alert">
              {meeting.missing.length === 1
                ? "Falta 1"
                : `Faltan ${meeting.missing.length}`}
            </StatusPill>
          ) : hasContents(meeting) ? (
            <StatusPill tone="ok" icon="check">
              Completo
            </StatusPill>
          ) : (
            <span className="st" data-tone="neutral">
              Sin contenidos
            </span>
          ))}
      </div>
      {compact ? (
        <p className="muted">
          {[
            meeting.series ? `Serie ${meeting.series}` : null,
            meeting.message
              ? `Mensaje ${meeting.message.preacher ?? meeting.message.title}`
              : null,
            count(meeting.songs, "canción", "canciones"),
            count(meeting.announcements, "anuncio", "anuncios"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : (
        <>
          {meeting.series && <p className="muted">Serie {meeting.series}</p>}
          <Checklist meeting={meeting} />
        </>
      )}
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
          {meeting.opensSetlist === false ? (
            <p className="muted">
              Canciones: {meeting.songs}, a cargo de Música
            </p>
          ) : (
            <div className="card-links">
              <TapList>
                <TapRow href={`/repertorio/${meeting.id}`} title="Canciones" />
              </TapList>
            </div>
          )}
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
      {/* A <nav>, not a <p>: links outside a nav get the global action-link
          colour, which made the current filter's text the same as its fill. */}
      <nav className="filter-pills" aria-label="Filtro">
        <Link
          href={`${base}&periodo=proximas`}
          aria-current={
            period === "proximas" && !onlyMissing ? "page" : undefined
          }
        >
          Próximas
        </Link>
        <Link
          href={`${base}&periodo=proximas&filtro=faltantes`}
          aria-current={
            period === "proximas" && onlyMissing ? "page" : undefined
          }
        >
          Con faltantes {missingCount}
        </Link>
        <Link
          href={`${base}&periodo=pasadas`}
          aria-current={period === "pasadas" ? "page" : undefined}
        >
          Pasadas
        </Link>
      </nav>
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

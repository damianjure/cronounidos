"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type MouseEvent, type ReactNode } from "react";
import { DateTile } from "@/components/date-tile";
import { StripBlocks, useWide } from "@/components/meeting/meeting-desk";
import { useDeskRead } from "@/components/use-desk-read";
import {
  chosenMeeting,
  type DeskActivity,
  type DeskMaterials,
  type DeskRow,
} from "@/lib/materials-desk";
import type { StripBlock } from "@/lib/meeting-desk";

/**
 * «Materiales» on a computer: meetings at the left, the chosen one's Setlist
 * and Multimedia at the right. On a phone it draws its children and nothing
 * else, and asks for nothing.
 */
export function MaterialsDesk({
  upcoming,
  past,
  canOpenMaterial,
  children,
}: {
  upcoming: DeskRow[];
  past: DeskRow[];
  canOpenMaterial: boolean;
  children: ReactNode;
}) {
  const wide = useWide();
  const asked = useSearchParams()?.get("reunion") ?? null;
  const all = [...upcoming, ...past];
  const picked = wide ? chosenMeeting(asked, upcoming, past) : null;
  const open = all.find((meeting) => meeting.id === picked);
  const ids = all.map((meeting) => meeting.id).join(",");
  const strips = useDeskRead<Record<string, StripBlock[]>>(
    wide && ids ? `/api/reuniones/tiras?ids=${ids}` : null,
  );
  if (!wide || !open) return children;

  const pick = (id: string) => (event: MouseEvent) => {
    // A new tab or window still opens the meeting's own screen.
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set("reunion", id);
    history.replaceState(null, "", url);
  };
  const rows = (list: DeskRow[], label: string) => (
    <ul className="library-rows" aria-label={label}>
      {list.map((meeting) => {
        const inside = (
          <>
            <DateTile date={meeting.date} />
            <span>
              <strong>{meeting.title}</strong>
              <small>{meeting.detail}</small>
              {meeting.state && <small>{meeting.state}</small>}
              {strips && strips !== "failed" && (
                <StripBlocks blocks={strips[meeting.id]} />
              )}
            </span>
          </>
        );
        const current = meeting.id === open.id ? "true" : undefined;
        const own = meeting.setlist
          ? `/repertorio/${meeting.id}`
          : canOpenMaterial
            ? `/material/${meeting.id}`
            : null;
        return (
          <li key={meeting.id}>
            {own ? (
              <Link
                className="work-row"
                href={own}
                aria-current={current}
                onClick={pick(meeting.id)}
              >
                {inside}
              </Link>
            ) : (
              <button
                type="button"
                className="work-row"
                aria-current={current}
                onClick={pick(meeting.id)}
              >
                {inside}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
  return (
    <>
      <h2 className="sr-only">Materiales</h2>
      <div className="work-desk library-desk" data-fill>
        <div className="work-pane" data-list>
          {upcoming.length ? (
            rows(upcoming, "Próximas reuniones")
          ) : (
            <p className="muted">No hay reuniones próximas.</p>
          )}
          {past.length > 0 && (
            <details className="song-fold" open={!upcoming.length || undefined}>
              <summary>
                <h3>Pasadas</h3>
                <span className="muted">
                  {past.length === 1 ? "1 reunión" : `${past.length} reuniones`}
                </span>
              </summary>
              {rows(past, "Reuniones pasadas")}
            </details>
          )}
        </div>
        <div className="work-pane library-detail">
          <Chosen
            key={open.id}
            meeting={open}
            canOpenMaterial={canOpenMaterial}
          />
        </div>
      </div>
    </>
  );
}

function Chosen({
  meeting,
  canOpenMaterial,
}: {
  meeting: DeskRow;
  canOpenMaterial: boolean;
}) {
  const [attempt, setAttempt] = useState(0);
  const read = useDeskRead<DeskMaterials>(
    `/api/recursos/materiales/${meeting.id}?intento=${attempt}`,
  );
  return (
    <>
      <header className="library-detail-head library-meeting-head">
        <div>
          <h2>{meeting.title}</h2>
          <p className="muted">{meeting.detail}</p>
        </div>
        <nav aria-label={`Contenido de ${meeting.title}`}>
          {meeting.setlist && (
            <Link
              className="button button-primary"
              href={`/repertorio/${meeting.id}`}
            >
              Abrir Setlist
            </Link>
          )}
          {canOpenMaterial && (
            <Link
              className="button button-outline"
              href={`/material/${meeting.id}`}
            >
              Abrir Multimedia
            </Link>
          )}
        </nav>
      </header>
      {read === null ? (
        <p className="muted" role="status">
          Cargando…
        </p>
      ) : read === "failed" ? (
        <div>
          <p>No se pudo cargar la reunión.</p>
          <button
            type="button"
            className="button button-outline"
            onClick={() => setAttempt(attempt + 1)}
          >
            Reintentar
          </button>
        </div>
      ) : (
        <div className="library-detail-columns">
          <Setlist setlist={read.setlist} />
          {read.multimedia && <Multimedia multimedia={read.multimedia} />}
        </div>
      )}
    </>
  );
}

function Setlist({ setlist }: { setlist: DeskMaterials["setlist"] }) {
  return (
    <section>
      <h3>Setlist</h3>
      {setlist === "forbidden" ? (
        <p className="muted">No tenés acceso al setlist de esta reunión.</p>
      ) : setlist === "failed" ? (
        <p role="alert">No se pudo cargar el setlist.</p>
      ) : (
        <>
          <p className="muted">{setlist.status}</p>
          {setlist.songs?.length === 0 && (
            <p className="muted">Todavía no hay canciones.</p>
          )}
          {setlist.songs && setlist.songs.length > 0 && (
            <ol className="library-lines">
              {setlist.songs.map((song, index) => (
                <li key={song.id}>
                  <div>
                    <strong>{index + 1}</strong>
                    <span>{song.title}</span>
                    {song.key && <small>Tono {song.key}</small>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

function Multimedia({
  multimedia,
}: {
  multimedia: NonNullable<DeskMaterials["multimedia"]>;
}) {
  return (
    <section>
      <h3>Multimedia</h3>
      {multimedia === "failed" ? (
        <p role="alert">No se pudo cargar el material.</p>
      ) : (
        <>
          {multimedia.missing.length > 0 && (
            <p role="alert">
              No se pudieron leer {multimedia.missing.join(" ni ")}.
            </p>
          )}
          {!multimedia.activities.length && (
            <p className="muted">Todavía no hay material en esta reunión.</p>
          )}
          <ul className="library-activities">
            {multimedia.activities.map((activity) => (
              <Activity key={activity.blockKey} activity={activity} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Activity({ activity }: { activity: DeskActivity }) {
  return (
    <li>
      <div className="library-activity-head">
        <h4>{activity.name}</h4>
        {activity.state && (
          <span
            className="st"
            data-tone={activity.state === "prepared" ? "ok" : "warn"}
          >
            {activity.state === "prepared" ? "✓ Preparado" : "Nuevo"}
          </span>
        )}
      </div>
      {activity.songs.length > 0 && <p>{activity.songs.join(", ")}</p>}
      {activity.notes.map((note) => (
        <p key={note.id}>
          {note.title}
          {note.missing && (
            <>
              {" "}
              <span className="st" data-tone="warn">
                Falta la letra
              </span>
            </>
          )}
        </p>
      ))}
      {activity.links.map((link) => (
        <a
          key={link.url}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {link.label} ↗
        </a>
      ))}
    </li>
  );
}

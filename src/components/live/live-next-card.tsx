"use client";
// «Sigue»: what to get ready, and before the start the substitute choice.
import {
  minutesLabel,
  type LiveRelay,
  type LiveSnapshot,
} from "@/lib/live/model";
import { songLeadLabel, substituteCandidates } from "@/lib/live/presentation";
import { guestLabel, resourceHref } from "@/lib/agenda/model";
import { readSubstituteCandidates } from "@/lib/live-actions";
import { LiveNotes } from "@/components/live/live-notes";
import { useActivityTone } from "@/components/activity-capsule";
import type { LiveView } from "./live-view";
import type { useBlockSongs } from "./use-block-songs";
import type { useLiveCandidates } from "./use-live-candidates";
import type { useLiveCommands } from "./use-live-commands";

type Candidates = ReturnType<typeof useLiveCandidates>;

export function LiveNextCard({
  snapshot,
  view,
  next,
  relay,
  pending,
  online,
  loadCandidates,
  setSubstitutes,
  substitutes,
  candidateError,
  chooseSubstitute,
  nextSongs,
}: {
  snapshot: LiveSnapshot;
  view: LiveView;
  next: NonNullable<LiveView["next"]>;
  relay: LiveRelay | null;
  pending: boolean;
  online: boolean;
  loadCandidates: Candidates["loadCandidates"];
  setSubstitutes: Candidates["setSubstitutes"];
  substitutes: Candidates["substitutes"];
  candidateError: string;
  chooseSubstitute: ReturnType<typeof useLiveCommands>["chooseSubstitute"];
  nextSongs: ReturnType<typeof useBlockSongs>[string];
}) {
  const {
    active,
    focus,
    waiting,
    nextName,
    nextTag,
    nextWhen,
    nextResponsible,
    nextAll,
    nextPeople,
  } = view;
  const tone = useActivityTone();
  const toneOf = (block: typeof next) =>
    tone({
      name: block.name,
      free: block.kind === "free",
      teams: block.people.map((p) => p.team),
    });
  return (
    <section
      className="live-band live-next"
      data-team={toneOf(next)}
      data-same-team={(active && toneOf(active) === toneOf(next)) || undefined}
      data-prepare={focus.prepare || undefined}
      data-big={!snapshot.canOperate || undefined}
      data-hero={waiting || undefined}
      aria-label="Próxima actividad"
    >
      {waiting && <p className="live-ready">Lista para iniciar</p>}
      {/* Starting is not enough: the server gives this list to who leads. */}
      {waiting && snapshot.canLead && (
        <label className="field">
          Suplente del control (opcional)
          <select
            value=""
            disabled={pending || !online}
            onFocus={() =>
              loadCandidates(readSubstituteCandidates, setSubstitutes)
            }
            onChange={(e) =>
              void chooseSubstitute(
                e.target.value === "none" ? "" : e.target.value,
              )
            }
          >
            <option value="">{relay?.substituteName ?? "Sin suplente"}</option>
            {relay?.substituteName && (
              <option value="none">Quitar suplente</option>
            )}
            {substituteCandidates(substitutes, relay?.substituteName).map(
              (c) => (
                <option key={c.userId} value={c.userId}>
                  {c.name}
                </option>
              ),
            )}
          </select>
          {candidateError && (
            <span role="alert" className="muted">
              {candidateError}
            </span>
          )}
        </label>
      )}
      <p className="live-tag">
        {nextTag} · {nextWhen}
      </p>
      <h2>{nextName}</h2>
      <p className="live-next-meta">
        {minutesLabel(next.durationSeconds)}
        {nextResponsible.length > 0 &&
          ` · Responsable: ${nextResponsible.join(", ")}`}
      </p>
      {nextSongs.length > 0 && (
        <ol className="live-songs" aria-label="Canciones">
          {nextSongs.map((song) => (
            <li key={song.key}>
              <span className="live-song-title">{song.title}</span>
              {songLeadLabel(song) && (
                <span className="live-song-lead">{songLeadLabel(song)}</span>
              )}
            </li>
          ))}
        </ol>
      )}
      {nextPeople && (
        <div className="live-people">
          <h3>Quiénes intervienen</h3>
          {nextPeople.mode === "names" ? (
            nextPeople.people.length || next.guests.length ? (
              <ul>
                {next.guests.map((g, i) => (
                  <li key={`guest-${i}`}>
                    {guestLabel(g)} <small>(invitado)</small>
                  </li>
                ))}
                {nextPeople.people.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">Sin responsables asignados.</p>
            )
          ) : (
            <>
              <p className="live-teams">{nextPeople.teams}</p>
              <details>
                <summary>Ver los {nextPeople.total}</summary>
                <ul>
                  {nextAll.map((p, i) => (
                    <li key={i}>
                      {p.name ?? "Persona asignada"}
                      {p.role ? ` · ${p.role}` : ""}
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </div>
      )}
      {/* The parts below carry their own notes. */}
      {!snapshot.canOperate && <LiveNotes block={{ ...next, parts: [] }} />}
      {next.parts.length > 0 && (
        <div className="live-parts">
          <h3>Partes</h3>
          <ol>
            {next.parts.map((p) => (
              <li key={p.id}>
                {p.title} <small>· {minutesLabel(p.durationSeconds)}</small>
                {p.personName ? <small> · {p.personName}</small> : null}
                {p.note && <p className="live-note">{p.note}</p>}
                {Object.values(p.areaNotes).map((note, i) => (
                  <p key={i} className="live-note">
                    {note}
                  </p>
                ))}
              </li>
            ))}
          </ol>
        </div>
      )}
      {next.files.map((file) => {
        const href = resourceHref(file.id, file.url, file.hasFile);
        return href ? (
          <a
            key={file.id}
            className="live-file"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {file.title}
            <span className="muted"> · abre en otra pestaña</span>
          </a>
        ) : null;
      })}
    </section>
  );
}

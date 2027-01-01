"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TeamAvatar } from "@/components/team-avatar";
import { chooseReplacement } from "@/components/bandeja/choose-replacement";
import { StatusPill } from "@/components/status-pill";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { useDeskRead } from "@/components/use-desk-read";
import { initials } from "@/lib/avatar";
import type { GapDesk, GapPost } from "@/lib/bandeja-desk-load";
import { agoLabel } from "@/lib/entre-equipos";
import { splitReplacements } from "@/lib/bandeja-desk";
import { firstName } from "@/lib/home-admin";
import { steppedAwayText } from "@/lib/staffing/model";
import { fullDateLabel } from "@/lib/date-label";
import {
  confirmHint,
  confirmLabel,
  meetingDayLabel,
} from "@/lib/staffing/assign-list";

const SAID = {
  can: { tone: "ok", icon: "check", label: "Dijo que puede" },
  offered: { tone: "ok", icon: "check", label: "Ofreció este día" },
  unsure: { tone: "warn", icon: "clock", label: "Aún no sabe" },
  none: { tone: "warn", icon: "clock", label: "Sin responder" },
  cannot: { tone: "bad", icon: "x", label: "Dijo que no puede" },
  away: { tone: "bad", icon: "x", label: "Cargó una ausencia" },
} as const;

/** Who said no, why, and who can take the post, chosen without leaving. */
export function GapPanel({
  meetingId,
  teamId,
  active,
  onDone,
}: {
  meetingId: string;
  teamId: string;
  active: boolean;
  onDone: (text: string) => void;
}) {
  const [round, setRound] = useState(0);
  const read = useDeskRead<GapDesk>(
    active
      ? `/api/bandeja/puesto?meeting=${meetingId}&team=${teamId}&v=${round}`
      : null,
  );
  const meetingHref = `/cronograma/${meetingId}/personas`;
  if (read === null)
    return (
      <p className="muted" role="status">
        Cargando quién puede…
      </p>
    );
  if (read === "failed")
    return (
      <>
        <p>No se pudo cargar quién puede.</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => setRound(round + 1)}
        >
          Reintentar
        </Button>
        <Link className="button-text touch-link" href={meetingHref}>
          Abrir reunión
        </Link>
      </>
    );
  const day = fullDateLabel(`${read.date}T12:00:00Z`, "UTC").replace(
    / de \d{4}$/,
    "",
  );
  const when = [
    `${read.title}`,
    `${day.replace(",", "")}${read.time ? `, ${read.time}` : ""}`,
  ];
  const names = [
    ...new Set(
      [...read.posts, ...read.direct.filter((p) => !p.leftTeam)].map(
        (p) => p.personName,
      ),
    ),
  ];
  return (
    <div className="gap-panel">
      <div className="gap-head">
        <div>
          <h2>{names.length ? `${names.join(", ")} no puede` : read.title}</h2>
          <p className="muted">
            {[read.posts.length === 1 && read.posts[0].role, ...when]
              .filter(Boolean)
              .join(" · ")}
            {read.posts.length === 1 && said(read.posts[0])}
          </p>
        </div>
        <Link className="button button-outline" href={meetingHref}>
          Abrir reunión
        </Link>
      </div>
      {!read.posts.length && !read.direct.length && (
        <p className="muted">Abrí la reunión para cubrir el puesto.</p>
      )}
      {read.direct.map((p) => (
        <p key={`${p.personName}-${p.activity}`}>
          {steppedAwayText(p.personName, p.leftTeam)} en «{p.activity}». Abrí la
          reunión para reemplazar.
        </p>
      ))}
      {read.posts.map((post) => (
        <section key={post.positionId} aria-label={post.role}>
          {read.posts.length > 1 && (
            <h3>
              {post.role}
              <span className="muted">{said(post)}</span>
            </h3>
          )}
          {post.reason && <p className="gap-reason">«{post.reason}»</p>}
          {post.reasonFailed && (
            <p className="muted" role="alert">
              No pudimos leer el motivo.
            </p>
          )}
          {read.closed ? (
            <p className="muted">La reunión ya cerró.</p>
          ) : !read.canAssign ? (
            <p className="muted">No asignás personas en este equipo.</p>
          ) : (
            <>
              <h3>Quién puede reemplazar a {firstName(post.personName)}</h3>
              {read.published && (
                <p className="muted">
                  La reunión está publicada: al asignar se avisa a quien tiene
                  cuenta.
                </p>
              )}
              {read.unchecked ? (
                <p className="muted">No pudimos leer quién puede ese día.</p>
              ) : (
                read.nobodyAsked && (
                  <p className="muted">
                    Todavía no se preguntó quién puede el{" "}
                    {meetingDayLabel(read.date)}.{" "}
                    <Link
                      href={`/mi-area/equipo?tab=disponibilidad&equipo=${teamId}`}
                    >
                      Preguntar quién puede
                    </Link>
                  </p>
                )
              )}
              {post.candidates.length ? (
                <Candidates
                  meetingId={meetingId}
                  team={read.teamName}
                  version={read.version}
                  post={post}
                  answers={!read.unchecked && !read.nobodyAsked}
                  onDone={(text) => {
                    onDone(text);
                    setRound(round + 1);
                  }}
                />
              ) : (
                <p className="muted">No hay nadie más en el equipo.</p>
              )}
            </>
          )}
        </section>
      ))}
    </div>
  );
}

function said(post: GapPost) {
  const ago = post.respondedAt ? agoLabel(post.respondedAt) : "";
  return ago ? ` · respondió ${ago}` : "";
}

function Candidates({
  team,
  meetingId,
  version,
  post,
  answers,
  onDone,
}: {
  team: string;
  meetingId: string;
  version: number;
  post: GapPost;
  /** False when the answers of the day say nothing, so no state is claimed. */
  answers: boolean;
  onDone: (text: string) => void;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState("");
  const [error, setError] = useState("");
  const { first: free, rest } = splitReplacements(post.candidates);
  const [top] = free;
  const row = (person: GapPost["candidates"][number]) => {
    const state = SAID[person.state];
    return (
      <li key={person.id}>
        <TeamAvatar
          team={team}
          size="sm"
          initials={initials("", "", person.name)}
        />
        <div>
          <strong>{person.name}</strong>
          <small>
            {[person.note, person.noAccount && "Sin cuenta: avisale vos"]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {picked === person.id && <small>{confirmHint(person)}</small>}
        </div>
        {(answers || person.state !== "none") && (
          <StatusPill tone={state.tone} icon={state.icon}>
            {state.label}
          </StatusPill>
        )}
        {person.state === "away" ? null : picked === person.id ? (
          <form
            action={async (form) => {
              const result = await chooseReplacement(form);
              if (result.message) return setError(result.message);
              onDone(result.done ?? "Asignado.");
              router.refresh();
            }}
          >
            <input type="hidden" name="meetingId" value={meetingId} />
            <input type="hidden" name="version" value={version} />
            <input type="hidden" name="positionId" value={post.positionId} />
            <input type="hidden" name="expected" value={post.expected} />
            <input type="hidden" name="status" value={post.status} />
            <input
              type="hidden"
              name="respondedAt"
              value={post.respondedAt ?? ""}
            />
            <input type="hidden" name="personId" value={person.id} />
            <SubmitButton name="ack" value="yes">
              {confirmLabel({ name: person.name, away: false })}
            </SubmitButton>
          </form>
        ) : (
          <Button
            type="button"
            variant={person.id === top?.id && !picked ? "default" : "outline"}
            aria-label={`Elegir a ${person.name}`}
            onClick={() => {
              setError("");
              setPicked(person.id);
            }}
          >
            Elegir
          </Button>
        )}
      </li>
    );
  };
  return (
    <>
      {error && (
        <p className="form-message error" role="alert">
          {error}
        </p>
      )}
      {free.length > 0 && <ul className="gap-people">{free.map(row)}</ul>}
      {rest.length > 0 && (
        <details className="gap-rest">
          <summary className="touch-link">Ver todo el equipo</summary>
          <ul className="gap-people">{rest.map(row)}</ul>
        </details>
      )}
    </>
  );
}

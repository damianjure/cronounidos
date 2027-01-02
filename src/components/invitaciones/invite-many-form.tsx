"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { EmptyState } from "@/components/empty-state";
import { LoadingRegion } from "@/components/loading-region";
import { SkeletonTapList } from "@/components/page-skeleton";
import { LinkShare } from "@/components/invitaciones/link-share";
import { Button } from "@/components/ui/button";
import { createPersonLink } from "@/app/(interno)/mi-area/invitaciones-actions";
import { inviteProgramAccess } from "@/app/(interno)/personas/invitaciones-actions";
import {
  namesList,
  sendSummary,
  sortInvitees,
  type Invitee,
} from "@/lib/invite-many";
import { personInvitationText, shareInvitation } from "@/lib/share";

type Team = { id: string; name: string };
type Sent = { status: "sent" | "existing" | "failed"; message?: string };
type LinkState = {
  url?: string;
  shared?: boolean;
  /** The share sheet did not open: the link is shown to copy it. */
  show?: boolean;
  message?: string;
};

const UNCONFIRMED =
  "No pudimos confirmarlo. Revisá la conexión y la lista de invitaciones.";
const people = (n: number) => (n === 1 ? "1 persona" : `${n} personas`);

/**
 * Reviews and invites. The list is the one the screen opened with: every
 * invitation refreshes the page behind, and nobody may vanish half way.
 */
export function InviteManyForm({
  team,
  teams,
  people: initial,
  loaded,
  back,
}: {
  team: Team;
  /** To choose another one; empty when the team was already decided. */
  teams: Team[];
  people: Invitee[];
  /** People just loaded, when it opens after «Cargar personas». */
  loaded: number;
  back: string;
}) {
  const [list, setList] = useState(initial);
  const [sent, setSent] = useState<Record<string, Sent>>({});
  const [links, setLinks] = useState<Record<string, LinkState>>({});
  const [step, setStep] = useState<"review" | "done">("review");
  const [progress, setProgress] = useState<{ at: number; of: number } | null>(
    null,
  );
  const [making, start] = useTransition();
  const router = useRouter();
  // The chosen team, while its people load: the page still has the old ones.
  const [loading, load] = useTransition();
  const [chosen, setChosen] = useState(team);
  const status = useRef<HTMLDivElement>(null);
  const { byEmail, byLink, needEmail } = sortInvitees(list);
  const total = byEmail.length + byLink.length;

  const send = async (rows: Invitee[]) => {
    for (const [at, person] of rows.entries()) {
      setProgress({ at: at + 1, of: rows.length });
      const form = new FormData();
      form.set("person", person.id);
      form.set("email", person.email ?? "");
      form.set("access", `collaborator:${team.id}`);
      const result = await inviteProgramAccess({ message: "" }, form).catch(
        () => ({ ok: false, message: UNCONFIRMED, existingAccount: false }),
      );
      setSent((all) => ({
        ...all,
        [person.id]: result.ok
          ? { status: result.existingAccount ? "existing" : "sent" }
          : { status: "failed", message: result.message },
      }));
    }
    setProgress(null);
    setStep("done");
    // The tapped button is gone: the result takes the focus.
    requestAnimationFrame(() => status.current?.focus());
  };

  const patchLink = (id: string, patch: LinkState) =>
    setLinks((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
  const messageFor = (person: Invitee, url: string) =>
    personInvitationText({ name: person.name, team: team.name, url });
  /** The link exists only once somebody wants to share it. */
  const share = (person: Invitee) =>
    start(async () => {
      let url = links[person.id]?.url;
      if (!url) {
        const form = new FormData();
        form.set("person", person.id);
        form.set("team", team.id);
        const made = await createPersonLink({ message: "" }, form).catch(
          () => ({ message: UNCONFIRMED, url: undefined }),
        );
        if (!made.url) return patchLink(person.id, { message: made.message });
        url = made.url;
        patchLink(person.id, { url, message: undefined });
      }
      // Without a share sheet, or if the browser refuses to open it after the
      // wait, the link stays on screen to be copied.
      const result =
        typeof navigator.share === "function"
          ? await shareInvitation(
              url,
              { share: (d) => navigator.share(d) },
              messageFor(person, url),
            )
          : "unavailable";
      if (result === "shared") patchLink(person.id, { shared: true });
      else if (result === "unavailable") patchLink(person.id, { show: true });
    });

  const teamField = (
    <TeamField
      team={loading ? chosen : team}
      teams={teams}
      disabled={Boolean(progress)}
      onChoose={(next) => {
        setChosen(next);
        load(() => router.replace(`/personas/invitar?equipo=${next.id}`));
      }}
    />
  );
  if (loading)
    return (
      <div className="bulk-review invite-many">
        {teamField}
        <p className="muted">Cargando {chosen.name}…</p>
        <LoadingRegion label={`Cargando ${chosen.name}`}>
          <SkeletonTapList rows={2} />
        </LoadingRegion>
        <Button disabled>Invitar</Button>
      </div>
    );

  if (!initial.length && !list.length)
    return (
      <>
        {teamField}
        <EmptyState
          framed
          title="Nadie para invitar"
          hint={`En ${team.name}, todos tienen cuenta o una invitación pendiente.`}
          action={
            <Link className="button button-outline" href={back}>
              Volver
            </Link>
          }
        />
      </>
    );

  if (step === "done") {
    const results = byEmail.map((p) => ({ ...p, ...sent[p.id] }));
    const failed = results.filter((r) => r.status === "failed");
    const pending = byLink.filter((p) => !links[p.id]?.shared);
    // The only filled button: the first one still without its link on screen.
    const next = pending.find((p) => !links[p.id]?.show);
    const summary = sendSummary({
      sent: results.filter((r) => r.status === "sent").length,
      existing: results.filter((r) => r.status === "existing").length,
      failed: failed.length,
      links: pending.length,
    });
    return (
      <div className="bulk-review invite-many">
        <div
          ref={status}
          tabIndex={-1}
          role="status"
          className={failed.length ? "notice" : "notice invite-done"}
        >
          <strong>{summary.title}</strong>
          {summary.details.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        {failed.length > 0 && (
          <Group id="invite-failed" title="Sin invitar" count={failed.length}>
            {failed.map((p) => (
              <Row key={p.id} name={p.name} note={p.message}>
                <Button
                  variant="outline"
                  aria-label={`Reintentar con ${p.name}`}
                  disabled={Boolean(progress)}
                  onClick={() => void send([p])}
                >
                  {progress ? "Enviando…" : "Reintentar"}
                </Button>
              </Row>
            ))}
          </Group>
        )}
        {byLink.length > 0 && (
          <Group
            id="invite-links"
            title="Enlaces"
            count={`${byLink.length - pending.length} de ${byLink.length}`}
          >
            {byLink.map((p) => {
              const link = links[p.id];
              return (
                <Row
                  key={p.id}
                  name={p.name}
                  note={link?.message}
                  below={
                    link?.show &&
                    link.url && (
                      <LinkShare
                        url={link.url}
                        text={messageFor(p, link.url)}
                        onSent={() => patchLink(p.id, { shared: true })}
                      />
                    )
                  }
                >
                  {link?.shared ? (
                    <span className="st" data-tone="ok">
                      Compartido
                    </span>
                  ) : (
                    !link?.show && (
                      <Button
                        variant={p.id === next?.id ? "default" : "outline"}
                        aria-label={`Compartir el enlace de ${p.name}`}
                        disabled={making}
                        onClick={() => share(p)}
                      >
                        Compartir
                      </Button>
                    )
                  )}
                </Row>
              );
            })}
          </Group>
        )}
        {byLink.length > 0 && (
          <p className="muted">
            Cada enlace es para esa persona y sirve una vez.
          </p>
        )}
        <Link className="button button-outline" href={back}>
          Listo
        </Link>
      </div>
    );
  }

  const drop = (id: string) => setList((all) => all.filter((p) => p.id !== id));
  const removable = (person: Invitee) => (
    <Button
      variant="text"
      aria-label={`Quitar a ${person.name}`}
      disabled={Boolean(progress)}
      onClick={() => drop(person.id)}
    >
      Quitar
    </Button>
  );
  return (
    <div className="bulk-review invite-many">
      {loaded > 0 && (
        <div role="status" className="notice invite-done">
          <strong>
            {loaded === 1
              ? "Se cargó 1 persona"
              : `Se cargaron ${loaded} personas`}
          </strong>
        </div>
      )}
      {teamField}
      <p className="muted">Entran como Integrantes de {team.name}.</p>
      {byEmail.length > 0 && (
        <Group id="invite-mail" title="Por correo" count={byEmail.length}>
          {byEmail.map((p) => (
            <Row key={p.id} name={p.name} note={p.email}>
              {removable(p)}
            </Row>
          ))}
        </Group>
      )}
      {byLink.length > 0 && (
        <Group id="invite-link" title="Con enlace" count={byLink.length}>
          {byLink.map((p) => (
            <Row key={p.id} name={p.name} note="Sin correo">
              {removable(p)}
            </Row>
          ))}
        </Group>
      )}
      {needEmail.length > 0 && (
        <p className="muted">
          Falta el correo de {namesList(needEmail.map((p) => p.name))}. Podés
          invitar desde Equipo.
        </p>
      )}
      {total > 0 && (
        <Button disabled={Boolean(progress)} onClick={() => void send(byEmail)}>
          {progress
            ? `Invitando ${progress.at} de ${progress.of}…`
            : `Invitar a ${people(total)}`}
        </Button>
      )}
      {!progress && (
        <Link className="button button-text" href={back}>
          Ahora no
        </Link>
      )}
    </div>
  );
}

function TeamField({
  team,
  teams,
  disabled,
  onChoose,
}: {
  team: Team;
  teams: Team[];
  disabled: boolean;
  onChoose: (team: Team) => void;
}) {
  if (teams.length < 2) return null;
  return (
    <label className="field">
      Equipo
      <select
        value={team.id}
        disabled={disabled}
        onChange={(e) => {
          const next = teams.find((t) => t.id === e.target.value);
          if (next) onChoose(next);
        }}
      >
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Group({
  id,
  title,
  count,
  children,
}: {
  id: string;
  title: string;
  count: number | string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="bulk-heading">
        {title} <span>{count}</span>
      </h2>
      <div className="panel">
        <ul className="add-results">{children}</ul>
      </div>
    </section>
  );
}

function Row({
  name,
  note,
  below,
  children,
}: {
  name: string;
  note?: string | null;
  below?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className={below ? "invite-open" : undefined}>
      <span className="add-name">
        <strong>{name}</strong>
        {note && <small>{note}</small>}
      </span>
      {children}
      {below}
    </li>
  );
}

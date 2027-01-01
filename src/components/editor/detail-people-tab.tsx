"use client";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { unavailableOn } from "@/lib/availability/model";
import {
  addGuest,
  splitFullName,
  type Catalog,
  type EditorBlock,
  type EditorSnapshot,
  offerable,
} from "@/lib/editor/model";
import { personLabel } from "@/lib/people-label";
import { postsLinkLabel, type TeamPosts } from "@/lib/editor/team-posts";
import {
  toggleResponsible,
  type PickerData,
} from "@/lib/staffing/responsible-list";
import { AddWithoutAccount } from "./add-without-account";
import { QuickPersonForm, ResponsiblePicker } from "./responsible-picker";
import type { useDetailResponsibles } from "./use-detail-responsibles";

export type CreatePerson = (
  firstName: string,
  lastName: string,
  teamId: string | null,
) => Promise<{ personId: string; name: string } | null>;

/** «Personas»: the team's posts, the guests and who leads the activity. */
export function DetailPeopleTab({
  active,
  announce,
  busy,
  canCreatePerson,
  catalog,
  converting,
  createPerson,
  edit,
  hidden,
  listKey,
  pickerData,
  setChosenTeam,
  setConverting,
  setError,
  snapshot,
  team,
  teamPosts,
  toggle,
  unavailable,
}: {
  active: EditorBlock;
  announce: (message: string) => void;
  busy: boolean;
  canCreatePerson: boolean;
  catalog: Catalog;
  converting: number | null;
  createPerson: CreatePerson;
  edit: (patch: Partial<EditorBlock>) => void;
  hidden: boolean;
  pickerData: PickerData | null;
  setConverting: (index: number | null) => void;
  setError: (message: string) => void;
  snapshot: EditorSnapshot;
  teamPosts: Record<string, TeamPosts>;
  unavailable: ReturnType<typeof unavailableOn>;
} & ReturnType<typeof useDetailResponsibles>) {
  // A team with posts of its own fills them in Personas: the list of people is
  // not offered here, only the way to choose who leads (owner, 23/12/2026).
  const ownPosts = (teamPosts[active.teamId ?? ""]?.lines.length ?? 0) > 0;
  // Two people with the same name read «Name · Team», in every list of the
  // picker. The suffix goes after whatever the list added («(vos)»).
  const teamNames = new Map(catalog.teams.map((t) => [t.id, t.name]));
  const suffixes = new Map(
    catalog.people.map((p) => [
      p.id,
      personLabel(
        p.name,
        catalog.people,
        (p.teams ?? []).flatMap((id) => teamNames.get(id) ?? []),
      ).slice(p.name.length),
    ]),
  );
  // A suspended or deleted account is not offered; whoever is already in the
  // activity stays listed, so it can be read and taken out.
  const chosen = new Set(active.responsibles.map((r) => r.personId));
  const shown = new Set(offerable(catalog.people, chosen).map((p) => p.id));
  const hiddenIds = new Set(
    catalog.people.flatMap((p) => (shown.has(p.id) ? [] : p.id)),
  );
  const told = <T extends { id: string; name: string }>(people: T[]) =>
    people
      .filter((p) => !hiddenIds.has(p.id))
      .map((p) => ({ ...p, name: p.name + (suffixes.get(p.id) ?? "") }));
  const addProps = {
    canCreatePerson,
    disabled: busy,
    onGuest: (name: string) => {
      const added = addGuest(active.guests, name, "");
      if (added.ok) edit({ guests: added.guests });
      else
        setError(
          added.reason === "full"
            ? "Una actividad admite hasta 20 invitados."
            : "Ese invitado ya está en la actividad.",
        );
      return added.ok;
    },
    onCreatePerson: async (firstName: string, lastName: string) => {
      const created = await createPerson(firstName, lastName, team || null);
      if (!created) return false;
      edit({
        responsibles: toggleResponsible(
          active.responsibles,
          created.personId,
          team,
        ).responsibles,
      });
      announce(`${created.name} quedó en el directorio y como responsable.`);
      return true;
    },
  };
  const picker = (
    <ResponsiblePicker
      key={listKey}
      people={told(catalog.people)}
      data={
        pickerData && {
          ...pickerData,
          teams: pickerData.teams.map((t) => ({
            ...t,
            groups: t.groups.map((g) => ({ ...g, people: told(g.people) })),
          })),
        }
      }
      teams={catalog.teams}
      teamId={team}
      onTeam={(id) => setChosenTeam({ key: listKey, id })}
      day={snapshot.metadata.date}
      unavailable={unavailable}
      selected={chosen}
      onToggle={(id) => void toggle(id)}
      offerAdd={!ownPosts}
      {...addProps}
    />
  );
  return (
    <div data-detail-tab="personas" hidden={hidden}>
      {teamPosts[team] && (
        <section
          className="editor-team-posts"
          aria-label={`${teamPosts[team].name} en esta reunión`}
        >
          <h4>{teamPosts[team].name} en esta reunión</h4>
          {teamPosts[team].lines.length > 0 ? (
            <ul className="member-list">
              {teamPosts[team].lines.map((line) => (
                <li key={line.id}>{line.text}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">Todavía sin puestos.</p>
          )}
          {postsLinkLabel(teamPosts[team]) && (
            <Link
              className="title-action"
              href={`/cronograma/${snapshot.meetingId}/personas#equipo-${team}`}
            >
              {postsLinkLabel(teamPosts[team])}
            </Link>
          )}
        </section>
      )}
      <details className="editor-choices" data-detail-section="team" open>
        <summary>
          {teamPosts[team] ? "Conduce" : "Responsables"} (
          {active.responsibles.length + active.guests.length})
        </summary>
        {active.guests.map((g, index) =>
          converting === index ? (
            <QuickPersonForm
              key={`guest-${index}-${g.name}`}
              initial={splitFullName(g.name)}
              disabled={busy}
              submitLabel="Crear y reemplazar"
              onCancel={() => setConverting(null)}
              onSubmit={async (firstName, lastName) => {
                const created = await createPerson(
                  firstName,
                  lastName,
                  team || null,
                );
                if (!created) return;
                edit({
                  guests: active.guests.filter((_, i) => i !== index),
                  responsibles: [
                    ...active.responsibles,
                    {
                      assignmentId: null,
                      personId: created.personId,
                      teamId: team || null,
                      roleId:
                        catalog.roles.find((r) => r.name === g.role)?.id ??
                        null,
                    },
                  ],
                });
                setConverting(null);
                announce(
                  `${created.name} pasó al directorio y quedó como responsable.`,
                );
              }}
            />
          ) : (
            <div className="guest-row" key={`guest-${index}-${g.name}`}>
              <span>
                <strong>{g.name}</strong>
                <small>
                  <span className="guest-tag">Invitado</span> · Solo esta
                  actividad. Avisale vos.
                </small>
              </span>
              <button
                type="button"
                className="icon-button"
                disabled={busy}
                aria-label={`Quitar invitado ${g.name}`}
                onClick={() =>
                  edit({
                    guests: active.guests.filter((_, i) => i !== index),
                  })
                }
              >
                <Trash2 size={16} />
              </button>
              <input
                aria-label={`Función de ${g.name}`}
                placeholder="Función (ej.: Expositora)"
                maxLength={80}
                value={g.role}
                disabled={busy}
                onChange={(e) =>
                  edit({
                    guests: active.guests.map((guest, i) =>
                      i === index ? { ...guest, role: e.target.value } : guest,
                    ),
                  })
                }
              />
              {canCreatePerson && (
                <Button
                  type="button"
                  variant="text"
                  disabled={busy}
                  aria-label={`Guardar en el directorio a ${g.name}`}
                  onClick={() => setConverting(index)}
                >
                  Guardar en el directorio
                </Button>
              )}
            </div>
          ),
        )}
        {ownPosts ? (
          <>
            <details className="conduct-picker">
              <summary>Elegir quién conduce</summary>
              {picker}
            </details>
            <AddWithoutAccount key={listKey} {...addProps} />
          </>
        ) : (
          picker
        )}
        {active.responsibles.length > 0 && (
          <p className="assign-group-title responsible-chosen">Elegidas</p>
        )}
        {active.responsibles.map((r, index) => {
          const name =
            catalog.people.find((p) => p.id === r.personId)?.name ||
            "Persona no disponible";
          const roles = catalog.roles.filter(
            (role) => !role.teamId || role.teamId === r.teamId,
          );
          return (
            <div
              className="selection-row"
              key={r.assignmentId || `${r.personId}-${index}`}
            >
              <span>
                {name}
                <small>
                  {r.assignmentId
                    ? `${
                        catalog.roles.find((role) => role.id === r.roleId)
                          ?.name || "Responsable"
                      } · ${teamPosts[r.teamId ?? ""] ? "De antes" : "Asignación existente"}`
                    : "Confirmación pendiente al guardar"}
                </small>
                {/* A saved assignment keeps its role: changing it
                              would replace it and lose the confirmation. */}
                {!r.assignmentId &&
                  roles.length > 0 &&
                  !teamPosts[r.teamId ?? ""] && (
                    <select
                      className="guest-role"
                      aria-label={`Función de ${name}`}
                      value={r.roleId ?? ""}
                      disabled={busy}
                      onChange={(e) =>
                        edit({
                          responsibles: active.responsibles.map((other, i) =>
                            i === index
                              ? {
                                  ...other,
                                  roleId: e.target.value || null,
                                }
                              : other,
                          ),
                        })
                      }
                    >
                      <option value="">Sin función</option>
                      {roles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {role.name}
                        </option>
                      ))}
                    </select>
                  )}
              </span>
              <button
                type="button"
                className="icon-button"
                disabled={busy}
                aria-label={`Quitar responsable ${name}`}
                onClick={() =>
                  edit({
                    responsibles: active.responsibles.filter(
                      (_, i) => i !== index,
                    ),
                  })
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          );
        })}
      </details>
    </div>
  );
}

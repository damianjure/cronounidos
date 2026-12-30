"use client";
import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import {
  createTeam,
  joinTeam,
} from "@/app/(interno)/personas/new-team-actions";
import {
  addCount,
  MemberChoices,
  type MemberChoice,
} from "@/components/directory/member-choices";
import { useTeamsTour } from "@/components/tour/teams-tour";
import { Button } from "@/components/ui/button";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { UnsavedFields } from "@/components/ui/unsaved-fields";
import { useGuardedStack } from "@/components/ui/use-guarded-stack";

const UNCONFIRMED =
  "No pudimos confirmar el cambio. Revisá la conexión y la lista de equipos antes de reintentar.";
const teamHref = {
  personas: (id: string) =>
    `/personas?view=equipos&team=${id}&ok=equipo-creado`,
  equipo: (id: string) => `/mi-area/equipo?area=${id}&ok=equipo-creado`,
};

/**
 * «Equipo nuevo» (plan «bajar toques», tanda 5): name, roles and people without
 * leaving the sheet. Closing it with the team already created opens the team.
 */
export function NewTeamSheet({
  home,
  canRoles,
  tour = false,
}: {
  /** The screen it was opened from: the new team opens there. */
  home: keyof typeof teamHref;
  canRoles: boolean;
  /** Opened from «Más › Ayuda»: the tour is already going. */
  tour?: boolean;
}) {
  const router = useRouter();
  const formId = useId();
  const roleInput = useRef<HTMLInputElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  // The team, once created. With `people`, the sheet moves on to add them.
  const [saved, setSaved] = useState<string>();
  const [people, setPeople] = useState<MemberChoice[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  // The sheet stays open while saving refreshes the page under it.
  const sheet = useGuardedStack<string>(
    // Once created there is nothing to lose: closing opens the team.
    () => !saved && Boolean(name.trim() || role.trim() || roles.length),
    {
      busy: pending,
      onClosed: () => {
        if (saved) router.push(teamHref[home](saved));
      },
      stays: true,
    },
  );
  const keepTour = useTeamsTour(
    sheet.current ? (people ? "people" : "sheet") : saved ? null : "list",
    tour,
  );
  const fail = (message: string) => {
    setError(message);
    requestAnimationFrame(() => status.current?.focus());
  };
  const open = (id: string) =>
    sheet.close(() => router.push(teamHref[home](id)));
  const addRole = () => {
    if (role.trim()) setRoles([...roles, role.trim()]);
    setRole("");
    roleInput.current?.focus();
  };
  const create = (withPeople: boolean) =>
    start(async () => {
      const result = await createTeam({
        name,
        // A role typed and not added yet counts too.
        roles: [...roles, role],
        saved,
        people: withPeople,
      }).catch(() => null);
      if (!result) return fail(UNCONFIRMED);
      if (!result.ok) {
        if (result.saved) {
          setSaved(result.saved);
          keepTour();
        }
        return fail(result.message);
      }
      setError("");
      setSaved(result.team.id);
      keepTour();
      if (result.people) setPeople(result.people);
      else open(result.team.id);
    });
  const join = () =>
    start(async () => {
      const ok = await joinTeam({ team: saved!, people: selected }).catch(
        () => null,
      );
      if (ok) open(saved!);
      else
        fail(
          ok === null
            ? UNCONFIRMED
            : "No se pudo sumar a las personas. El equipo quedó creado.",
        );
    });
  return (
    <>
      <button
        type="button"
        className="button button-outline"
        data-tour="new-team"
        aria-haspopup="dialog"
        onClick={() => {
          setName("");
          setRole("");
          setRoles([]);
          setSaved(undefined);
          setPeople(null);
          setSelected([]);
          setError("");
          sheet.openRoot("team");
        }}
      >
        <Plus size={18} aria-hidden="true" />
        Equipo nuevo
      </button>
      {sheet.current && (
        <DetailSheet
          title={people ? `Sumar a ${name.trim()}` : "Equipo nuevo"}
          onClose={() => void sheet.leave()}
          footer={
            people ? (
              <Button
                type="button"
                data-tour="join-team"
                disabled={pending || !selected.length}
                onClick={join}
              >
                {pending ? "Guardando…" : addCount(selected.length)}
              </Button>
            ) : undefined
          }
        >
          <div className="stack add-sheet">
            {error && (
              <p ref={status} tabIndex={-1} className="notice" role="alert">
                {error}
              </p>
            )}
            {people ? (
              <MemberChoices
                people={people}
                selected={selected}
                onChange={setSelected}
              />
            ) : (
              <form
                id={formId}
                className="stack add-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (pending) return;
                  const button = (event.nativeEvent as SubmitEvent)
                    .submitter as HTMLButtonElement | null;
                  create(button?.value !== "solo");
                }}
              >
                <UnsavedFields />
                <label className="field">
                  Nombre
                  <input
                    required
                    maxLength={60}
                    autoComplete="off"
                    readOnly={Boolean(saved)}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                {canRoles && (
                  <div className="field">
                    <label htmlFor={`${formId}-role`}>
                      Funciones (opcional)
                    </label>
                    {roles.length > 0 && (
                      <div className="team-pills">
                        {roles.map((item, index) => (
                          <button
                            key={`${index}-${item}`}
                            type="button"
                            className="team-pill"
                            aria-pressed="true"
                            aria-label={`Quitar ${item}`}
                            onClick={() =>
                              setRoles(roles.filter((_, i) => i !== index))
                            }
                          >
                            {item}
                            <X size={16} aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                    <input
                      ref={roleInput}
                      id={`${formId}-role`}
                      maxLength={100}
                      autoComplete="off"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      onKeyDown={(e) => {
                        // Enter with a role written adds it instead of creating.
                        if (e.key !== "Enter" || !role.trim()) return;
                        e.preventDefault();
                        addRole();
                      }}
                    />
                    <Button type="button" variant="text" onClick={addRole}>
                      + Otra función
                    </Button>
                  </div>
                )}
                <Button
                  type="submit"
                  data-tour="create-team"
                  disabled={pending}
                >
                  {pending
                    ? "Guardando…"
                    : saved
                      ? "Reintentar"
                      : "Crear y sumar personas"}
                </Button>
                <Button
                  type="submit"
                  variant="text"
                  value="solo"
                  disabled={pending}
                >
                  Crear sin personas
                </Button>
              </form>
            )}
          </div>
        </DetailSheet>
      )}
      {sheet.dialog}
    </>
  );
}

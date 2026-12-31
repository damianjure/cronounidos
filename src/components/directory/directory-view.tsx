"use client";

import { TeamDot } from "@/components/team-dot";
import { useWide } from "@/components/meeting/meeting-desk";
import { PeopleDesk } from "./person-desk";
import { TapList, TapRow } from "@/components/tap-row";
import Link from "next/link";
import { directoryFilters, directoryFilterUrl } from "@/lib/ux-forms";
import { useDirectorySearch } from "./use-directory-search";
import { useSearchParams } from "next/navigation";
import { type ReactNode } from "react";
import { Search, ArrowLeft, ChevronRight, X } from "lucide-react";
import { TeamAvatar } from "@/components/team-avatar";
import { useMobileLayout } from "@/components/use-mobile-layout";
import {
  matchesDirectory,
  normalizeDirectorySearch,
  byName,
  type DirectoryState,
} from "@/lib/directory-presentation";
import { EmptyState } from "@/components/empty-state";

type PersonCard = {
  id: string;
  name: string;
  active: boolean;
  teamIds: string[];
  roles: string[];
  account: string | null;
  contact?: ReactNode;
};
type TeamCard = {
  id: string;
  name: string;
  active: boolean;
  /** Null when this account cannot read them: then no figure is shown. */
  members: number | null;
  roles: number | null;
  /** «Carla Domínguez» or «Ana, Luis»: who leads the team; empty when nobody. */
  lead?: string;
  detail: ReactNode;
};
export type DirectoryViewProps = {
  storageScope: string;
  people: PersonCard[];
  teams: TeamCard[];
  initialView: "personas" | "equipos";
  selectedTeam: string | null;
  addPerson: ReactNode;
  addTeam: ReactNode;
  generalRoles: ReactNode;
};
const counted = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
const members = (team: TeamCard) =>
  team.members === null
    ? null
    : counted(team.members, "integrante", "integrantes");
const lead = (team: TeamCard) =>
  team.lead ? `Responsable: ${team.lead}` : null;
/** «9 integrantes · 6 funciones», or who leads it when that cannot be read. */
const teamDetail = (team: TeamCard) =>
  [
    !team.active && "Inactivo",
    members(team) ?? lead(team),
    team.roles !== null && counted(team.roles, "función", "funciones"),
  ]
    .filter(Boolean)
    .join(" · ");

export function DirectoryView({
  storageScope,
  people,
  teams,
  initialView: requestedView,
  selectedTeam,
  addPerson,
  addTeam,
  generalRoles,
}: DirectoryViewProps) {
  const mobile = useMobileLayout();
  const wide = useWide();
  const initialView = requestedView;
  // An empty list is an empty directory (not a missing permission) when the
  // user is the one who can load people.
  const emptyDirectory = people.length === 0 && Boolean(addPerson);
  const params = useSearchParams();
  const filters = directoryFilters(params);
  const { state, team, sort } = filters;
  const [query, setQuery] = useDirectorySearch(storageScope, initialView);
  function setFilter(patch: Partial<typeof filters>) {
    // Native replaceState keeps filtering immediate and base-path safe without refetching people.
    const url = directoryFilterUrl(
      location.pathname,
      new URLSearchParams(params),
      { ...filters, ...patch },
    );
    // The person chosen on a computer stays in the address while filtering.
    const chosen = params.get("persona");
    history.replaceState(
      null,
      "",
      chosen
        ? `${url}${url.includes("?") ? "&" : "?"}persona=${encodeURIComponent(chosen)}`
        : url,
    );
  }
  const selected =
    initialView === "equipos" ? teams.find((t) => t.id === selectedTeam) : null;
  const visiblePeople = people
    .filter((p) => matchesDirectory(p, { query, state, team }))
    .sort(byName(sort));
  const visibleTeams = teams
    .filter(
      (t) =>
        normalizeDirectorySearch(t.name).includes(
          normalizeDirectorySearch(query),
        ) &&
        (state === "all" || t.active === (state === "active")),
    )
    .sort(byName(sort));
  const resultCount =
    initialView === "equipos" ? visibleTeams.length : visiblePeople.length;
  function reset() {
    setQuery("");
    setFilter({ state: "all", team: "", sort: "asc" });
  }
  const teamName = new Map(teams.map((t) => [t.id, t.name]));
  const countIn = (test: (p: PersonCard) => boolean) =>
    people.filter(test).length;
  const noTeam = countIn((p) => p.teamIds.length === 0);
  const inactive = countIn((p) => !p.active);
  const pills: {
    key: string;
    label: string;
    count?: number;
    on: boolean;
    patch: Partial<typeof filters>;
  }[] = [
    {
      key: "all",
      label: "Todas",
      count: people.length,
      on: !team && state === "all",
      patch: { team: "", state: "all" },
    },
    ...teams
      .filter((t) => t.active)
      .map((t) => ({
        key: t.id,
        label: t.name,
        on: team === t.id,
        patch: { team: t.id, state: "all" as DirectoryState },
      })),
    {
      key: "none",
      label: "Sin equipo",
      count: noTeam,
      on: team === "none",
      patch: { team: "none", state: "all" },
    },
    {
      key: "inactive",
      label: "Inactivas",
      count: inactive,
      on: state === "inactive" && !team,
      patch: { team: "", state: "inactive" },
    },
  ];
  // The list is grouped by first letter when it runs A–Z, like a phone's
  // contacts; Z–A keeps one flat list.
  const letterOf = (name: string) =>
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")[0]
      ?.toUpperCase() ?? "#";
  const searchField = (
    <label className="field directory-search">
      <span className="visually-hidden">
        Buscar {initialView === "equipos" ? "equipo" : "persona"}
      </span>
      <span className="directory-search-input">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          value={query}
          enterKeyHint="search"
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            initialView === "equipos" ? "Buscar equipo…" : "Buscar persona…"
          }
          maxLength={100}
        />
      </span>
    </label>
  );
  const filterControls = (
    <>
      <details className="directory-filters">
        <summary>Filtros</summary>
        <div className="directory-toolbar">
          {initialView === "personas" && (
            <label className="field">
              Equipo
              <select
                aria-label="Equipo"
                value={team}
                onChange={(e) => setFilter({ team: e.target.value })}
              >
                <option value="">Todos los equipos</option>
                <option value="none">Sin equipo visible</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="field">
            Estado
            <select
              aria-label="Estado"
              value={state}
              onChange={(e) =>
                setFilter({ state: e.target.value as DirectoryState })
              }
            >
              <option value="all">Todos</option>
              <option value="active">Activos</option>
              <option value="inactive">Inactivos</option>
            </select>
          </label>
          <label className="field">
            Orden
            <select
              aria-label="Orden"
              value={sort}
              onChange={(e) => setFilter({ sort: e.target.value })}
            >
              <option value="asc">Nombre A–Z</option>
              <option value="desc">Nombre Z–A</option>
            </select>
          </label>
        </div>
      </details>
      <div className="directory-list-heading">
        <p className="visually-hidden" aria-live="polite">
          {resultCount} {resultCount === 1 ? "resultado" : "resultados"}
        </p>
        {(query || state !== "all" || team || sort !== "asc") && (
          <button
            className="button button-outline"
            type="button"
            onClick={reset}
          >
            <X size={16} aria-hidden="true" />
            Limpiar filtros
          </button>
        )}
      </div>
    </>
  );
  const nothing = (initialView === "personas"
    ? visiblePeople.length === 0
    : visibleTeams.length === 0) && (
    <EmptyState
      title={
        initialView === "personas"
          ? emptyDirectory
            ? "Todavía no hay personas cargadas"
            : "No encontramos a nadie"
          : "No encontramos equipos"
      }
      hint={
        initialView === "personas" && people.length === 0
          ? emptyDirectory
            ? "Usá «Agregar persona» para cargar la primera."
            : "Tu cuenta no puede ver personas de otros equipos."
          : "Revisá el nombre o quitá los filtros."
      }
    />
  );
  if (wide && initialView === "personas")
    return (
      <PeopleDesk
        people={visiblePeople.map((person) => ({
          id: person.id,
          name: person.name,
          active: person.active,
          teams: person.teamIds
            .map((id) => teamName.get(id))
            .filter((n): n is string => Boolean(n)),
          roles: person.roles,
          account: person.account,
        }))}
        rail={(counts) => (
          <>
            {searchField}
            <div className="filter-pills" role="group" aria-label="Mostrar">
              {pills.map((pill) => {
                const count = pill.count ?? counts[pill.key];
                return (
                  <button
                    key={pill.key}
                    type="button"
                    aria-pressed={pill.on}
                    onClick={() => setFilter(pill.patch)}
                  >
                    {pill.label}
                    {count !== undefined && <span>{count}</span>}
                  </button>
                );
              })}
            </div>
            {filterControls}
          </>
        )}
        empty={nothing}
      />
    );

  return (
    <div
      className={
        initialView === "personas" ? "directory phone-only" : "directory"
      }
    >
      {selected ? (
        <section
          className="panel directory-team-detail"
          aria-label={`Equipo ${selected.name}`}
        >
          <Link className="directory-back" href="/personas?view=equipos">
            <ArrowLeft size={18} aria-hidden="true" />
            Equipos
          </Link>
          <div className="section-title">
            <h2>{selected.name}</h2>
            {!selected.active && (
              <span className="directory-chip">Equipo inactivo</span>
            )}
          </div>
          <p className="muted">
            {[members(selected), lead(selected)].filter(Boolean).join(" · ")}
          </p>
          {selected.detail}
        </section>
      ) : (
        <section className="panel">
          {initialView === "equipos" ? (
            <div className="section-title section-title-split">
              <h2>Equipos</h2>
              <div className="directory-add">{addTeam}</div>
            </div>
          ) : (
            <h2 className="visually-hidden">Personas</h2>
          )}
          <div className="directory-bar">
            {searchField}
            {initialView === "personas" && (
              <div className="directory-add">{addPerson}</div>
            )}
          </div>
          {initialView === "personas" && (
            <div className="filter-pills" role="group" aria-label="Mostrar">
              {pills.map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  aria-pressed={pill.on}
                  onClick={() => setFilter(pill.patch)}
                >
                  {pill.label}
                  {pill.count !== undefined && <span>{pill.count}</span>}
                </button>
              ))}
            </div>
          )}
          {filterControls}
          {initialView === "personas" ? (
            <ul
              className="directory-list tap-list"
              aria-label="Personas del directorio"
            >
              {visiblePeople.map((person, i) => {
                const letter = letterOf(person.name);
                const first =
                  sort === "asc" &&
                  (i === 0 || letterOf(visiblePeople[i - 1].name) !== letter);
                const names = person.teamIds
                  .map((id) => teamName.get(id))
                  .filter((n): n is string => Boolean(n));
                // «Responsable · Música» next to «Música» reads «Música · Responsable».
                const roles = person.roles.map((r) =>
                  names.includes(r.replace(/^Responsable · /, ""))
                    ? "Responsable"
                    : r,
                );
                const line = [...new Set([...names, ...roles])].join(" · ");
                // Only what is not normal is announced.
                const flags = [
                  !person.active && "Inactiva",
                  person.teamIds.length === 0 && "Sin equipo",
                  person.account && person.account !== "Cuenta aprobada"
                    ? person.account
                    : null,
                ].filter(Boolean);
                return (
                  <li key={person.id} className="directory-person tap-row">
                    {first && (
                      <span className="directory-letter" aria-hidden="true">
                        {letter}
                      </span>
                    )}
                    <Link href={`/personas/${person.id}`}>
                      <TeamAvatar
                        team={names[0]}
                        initials={person.name
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((n) => n[0])
                          .join("")}
                      />
                      <span className="tap-row-text">
                        <strong>{person.name}</strong>
                        {(line || flags.length > 0) && (
                          <small>
                            {line}
                            {flags.length > 0 && (
                              <span className="directory-flag">
                                {line ? " · " : ""}
                                {flags.join(" · ")}
                              </span>
                            )}
                          </small>
                        )}
                      </span>
                      <ChevronRight
                        size={18}
                        aria-hidden="true"
                        className="tap-row-arrow"
                      />
                    </Link>
                    {!mobile && person.contact}
                  </li>
                );
              })}
            </ul>
          ) : (
            <>
              <TapList label="Equipos del directorio">
                {visibleTeams.map((t) => (
                  <TapRow
                    key={t.id}
                    href={`/personas?view=equipos&team=${t.id}`}
                    lead={<TeamDot team={t.name} />}
                    title={
                      <>
                        <span className="visually-hidden">Ver equipo </span>
                        {t.name}
                      </>
                    }
                    detail={teamDetail(t)}
                  />
                ))}
              </TapList>
              <div className="directory-general">{generalRoles}</div>
            </>
          )}
          {nothing}
        </section>
      )}
    </div>
  );
}

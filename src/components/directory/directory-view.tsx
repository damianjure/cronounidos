"use client";

import Link from "next/link";
import { directoryFilters, directoryFilterUrl } from "@/lib/ux-forms";
import { useDirectorySearch } from "./use-directory-search";
import { useSearchParams } from "next/navigation";
import { type ReactNode } from "react";
import { Search, ArrowLeft, X } from "lucide-react";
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
  members: number;
  roles: number;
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
    history.replaceState(
      null,
      "",
      directoryFilterUrl(location.pathname, new URLSearchParams(params), {
        ...filters,
        ...patch,
      }),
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
  return (
    <div className="directory">
      {selected ? (
        <section
          className="panel directory-team-detail"
          aria-label={`Equipo ${selected.name}`}
        >
          <Link className="button button-ghost" href="/personas?view=equipos">
            <ArrowLeft size={18} />
            Volver a equipos
          </Link>
          <div className="section-title">
            <h2>{selected.name}</h2>
            <span className="directory-chip">
              {selected.active ? "Equipo activo" : "Equipo inactivo"}
            </span>
          </div>
          <p className="muted">
            {selected.members} integrantes visibles · {selected.roles} roles del
            equipo
          </p>
          <p className="muted">El rol no da permisos.</p>
          {selected.detail}
        </section>
      ) : (
        <section className="panel">
          <div className="section-title section-title-split">
            <h2>{initialView === "equipos" ? "Equipos" : "Personas"}</h2>
            <div className="directory-add">
              {initialView === "equipos" ? addTeam : addPerson}
            </div>
          </div>
          <div className="directory-toolbar">
            <label className="field directory-search">
              <span className="visually-hidden">
                Buscar {initialView === "equipos" ? "equipo" : "persona"}
              </span>
              <span className="directory-search-input">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar por nombre…"
                  maxLength={100}
                />
              </span>
            </label>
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
          <div className="directory-list-heading">
            <p className="muted" aria-live="polite">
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
          {initialView === "personas" ? (
            <ul className="directory-list" aria-label="Personas del directorio">
              {visiblePeople.map((person) => (
                <li key={person.id} className="directory-person">
                  <div className="directory-person-main">
                    <span className="directory-avatar" aria-hidden="true">
                      {person.name
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")}
                    </span>
                    <div>
                      <Link
                        className="directory-person-link"
                        href={`/personas/${person.id}`}
                      >
                        <strong>{person.name}</strong>
                      </Link>
                      {person.roles.length > 0 && (
                        <small className="muted">
                          {person.roles.join(" · ")}
                        </small>
                      )}
                      {!mobile && person.contact}
                      {person.account && (
                        <small className="muted">{person.account}</small>
                      )}
                    </div>
                  </div>
                  <div className="directory-tags">
                    <span
                      className={`directory-chip directory-status ${person.active ? "is-active" : "is-inactive"}`}
                    >
                      {person.active ? "Activa" : "Inactiva"}
                    </span>
                    {person.teamIds.length ? (
                      person.teamIds.map((id) => {
                        const t = teams.find((t) => t.id === id);
                        return t ? (
                          <Link
                            className="directory-chip"
                            key={id}
                            href={`/personas?view=equipos&team=${id}`}
                          >
                            {t.name}
                          </Link>
                        ) : null;
                      })
                    ) : (
                      <span className="muted">Sin equipo visible</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <ul
                className="directory-team-grid"
                aria-label="Equipos del directorio"
              >
                {visibleTeams.map((t) => (
                  <li key={t.id} className="directory-team-card">
                    <h3>{t.name}</h3>
                    <p className="muted">
                      {t.active ? "Activo" : "Inactivo"} · {t.members}{" "}
                      integrantes visibles · {t.roles} roles
                    </p>
                    <Link
                      className="button button-outline"
                      href={`/personas?view=equipos&team=${t.id}`}
                      aria-label={`Ver equipo ${t.name}`}
                    >
                      Ver equipo
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="directory-general">{generalRoles}</div>
            </>
          )}
          {(initialView === "personas"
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
          )}
        </section>
      )}
    </div>
  );
}

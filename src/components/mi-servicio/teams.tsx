import { TeamDot } from "@/components/team-dot";
import { EmptyState } from "@/components/empty-state";
import type { ServiceTeam } from "@/lib/mi-servicio";

function PrimaryRole({ name }: { name: string }) {
  return (
    <>
      <span aria-hidden="true">★</span> {name}
      <span className="sr-only"> (Función principal)</span>
    </>
  );
}

export function ServiceTeamSummary({ teams }: { teams: ServiceTeam[] }) {
  return (
    teams.length > 0 && (
      <ul className="member-list" aria-label="Tus equipos">
        {teams.map(({ key, name, roles }) => (
          <li key={key}>
            {name}
            {roles
              .filter(({ primary }) => primary)
              .map((role) => (
                <span key={role.name}>
                  {" "}
                  · <PrimaryRole name={role.name} />
                </span>
              ))}
          </li>
        ))}
      </ul>
    )
  );
}

export function ServiceFunctions({ teams }: { teams: ServiceTeam[] }) {
  if (!teams.length)
    return <EmptyState title="Todavía no estás en ningún equipo" />;
  return (
    <section className="panel" aria-labelledby="service-functions-title">
      <h2 id="service-functions-title">Tus funciones</h2>
      <ul className="member-list">
        {teams.map(({ key, name, roles }) => (
          <li className="team-line" key={key}>
            <TeamDot team={name} mine />
            <div>
              <h3 className="item-title">{name}</h3>
              {roles.length ? (
                <ul>
                  {roles.map((role) => (
                    <li key={role.name}>
                      {role.primary ? (
                        <PrimaryRole name={role.name} />
                      ) : (
                        role.name
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Sin función asignada</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

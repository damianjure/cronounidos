import { FoldPanel } from "@/components/meeting/fold-panel";
import { groupByState, type MatrixPerson } from "@/lib/staffing/people-matrix";

/**
 * «Quién está libre»: the organization's people by state for this meeting.
 * A closed fold for whoever plans; it only lists, assigning stays in the
 * positions above. «Libre» comes first and empty groups are left out.
 * «Sin asignar» (people whose teams have no gap) is usually most of the
 * church, so its names wait behind their own closed fold.
 */
export function PeopleFree({ people }: { people: MatrixPerson[] }) {
  const groups = groupByState(people);
  const free = groups.find((g) => g.state === "free")?.people.length ?? 0;
  return (
    <FoldPanel
      row
      id="quien-esta-libre"
      title="Quién está libre"
      tone="neutral"
      state={`${free} ${free === 1 ? "libre" : "libres"}`}
    >
      <div className="people-free">
        {free === 0 && (
          <p className="muted">Nadie libre para los puestos vacíos.</p>
        )}
        {groups
          .filter((g) => g.people.length > 0)
          .map((g) => (
            <section key={g.state} data-state={g.state}>
              <h3>
                {g.label} <small>({g.people.length})</small>
              </h3>
              {g.state === "unassigned" ? (
                <details className="page-help">
                  <summary>
                    {g.people.length === 1
                      ? "Ver la persona"
                      : `Ver las ${g.people.length} personas`}
                  </summary>
                  <PeopleList people={g.people} />
                </details>
              ) : (
                <PeopleList people={g.people} />
              )}
            </section>
          ))}
      </div>
    </FoldPanel>
  );
}

function PeopleList({ people }: { people: MatrixPerson[] }) {
  return (
    <ul className="member-list">
      {people.map((p) => (
        <li key={p.personId}>
          {p.name}
          {p.teams.length ? <small> · {p.teams.join(", ")}</small> : null}
        </li>
      ))}
    </ul>
  );
}

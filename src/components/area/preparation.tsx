import Link from "next/link";
import { z } from "zod";
import { EmptyState } from "@/components/empty-state";
import { SubmitButton } from "@/components/submit-button";
import { TapList, TapRow } from "@/components/tap-row";
import { WideWrap } from "@/components/team/by-width";
import { AreaTasks } from "@/components/area/area-tasks";
import { AreaProposals } from "@/components/area/area-proposals";
import { BlockIndications } from "@/components/area/block-indications";
import type { requireAccess } from "@/lib/auth";
import { isDbError } from "@/lib/db-errors";
import {
  areaPrepSchema,
  areaProgress,
  areaStates,
  indicationRows,
  stateLabel,
} from "@/lib/area-prep";
import { setAreaState } from "@/app/(interno)/mi-area/actions";
import type { preparationLink } from "@/app/(interno)/mi-area/prep-link";

const blockRows = z.array(z.object({ blockKey: z.uuid(), name: z.string() }));

/** The preparation of one team for one meeting: state, tasks, indications. */
export async function Preparation({
  client,
  orgId,
  meeting,
  team,
  production,
  canPropose,
  prepLink,
  savedBlock,
  whoCan,
}: {
  client: Awaited<ReturnType<typeof requireAccess>> extends infer T
    ? T extends { client: infer C }
      ? C
      : never
    : never;
  orgId: string;
  meeting: string;
  team: string;
  production: boolean;
  canPropose: boolean;
  prepLink: ReturnType<typeof preparationLink>;
  savedBlock?: string;
  /** «Quién puede», under the indications on a computer. */
  whoCan?: React.ReactNode;
}) {
  const prep = await client.rpc("list_area_prep", {
    p_meeting: meeting,
    p_team: team,
  });
  const parsed = areaPrepSchema.safeParse(prep.data);
  // «Forbidden» means this person has no task here; anything else is a failure.
  if (
    (prep.error && !isDbError(prep.error, "forbidden")) ||
    (!prep.error && !parsed.success)
  )
    return (
      <section className="panel">
        <p className="notice error" role="alert">
          No se pudo cargar tu equipo. Reintentá.
        </p>
      </section>
    );
  if (!parsed.success)
    return (
      <EmptyState
        framed
        title="Sin tareas en esta reunión"
        hint="Solo ves lo asignado a vos."
        action={
          <Link className="button button-outline" href="/inicio">
            Ver mis asignaciones
          </Link>
        }
      />
    );
  const {
    tasks,
    state,
    canManage,
    canCancel,
    proposals,
    cancelled,
    deleted,
    me,
    proposable,
  } = parsed.data;
  const progress = areaProgress(tasks);
  const missing = progress.required - progress.done;
  // «Tu próximo paso» is the viewer's own work, never a teammate's.
  const mine = tasks.filter((t) => t.assignees.some((x) => x.personId === me));
  const nextTask =
    mine.find((t) => t.required && !t.done) ?? mine.find((t) => !t.done);
  const [blocksResult, indicationsResult, peopleResult] = await Promise.all([
    client.rpc("list_area_blocks", { p_meeting: meeting, p_team: team }),
    client.rpc("list_block_indications", { p_meeting: meeting }),
    canManage || canCancel
      ? client
          .from("team_memberships")
          .select("person_id,people(first_name,last_name,active)")
          .eq("org_id", orgId)
          .eq("team_id", team)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const blocks = blockRows.safeParse(blocksResult.data);
  const indications = indicationRows.safeParse(indicationsResult.data);
  const candidates = (peopleResult.data ?? [])
    .map((row) => {
      const p = row.people as unknown as {
        first_name: string;
        last_name: string;
        active: boolean;
      } | null;
      return p?.active
        ? {
            personId: row.person_id as string,
            name: `${p.first_name} ${p.last_name}`,
          }
        : null;
    })
    .filter((x): x is { personId: string; name: string } => !!x)
    .sort((x, y) => x.name.localeCompare(y.name, "es"));
  return (
    <>
      <WideWrap className="team-desk-prep">
        {nextTask && (
          <section
            className="panel home-step"
            aria-labelledby="area-next-title"
          >
            <p className="home-next-kicker">Tu próximo paso</p>
            <h2 id="area-next-title">
              <a href={`#tarea-${nextTask.id}`}>{nextTask.title}</a>
            </h2>
          </section>
        )}
        <h2 className="section-heading" id="state-title">
          Preparación
        </h2>
        <section className="panel area-state" aria-labelledby="state-title">
          {/* Whoever sets the state reads it on the control; the rest need it
            written. */}
          {!canManage && (
            <p>
              <span className="st" data-tone="neutral">
                <span aria-hidden="true">
                  {state === "pending"
                    ? "◷"
                    : state === "ready"
                      ? "✓"
                      : "—"}{" "}
                </span>
                {stateLabel(state)}
              </span>
            </p>
          )}
          <p className="muted">
            {progress.label}
            {state === "pending" && progress.required === 0 && canManage
              ? ": marcala lista cuando esté."
              : ""}
          </p>
          {canManage ? (
            <form action={setAreaState}>
              <input type="hidden" name="meeting" value={meeting} />
              <input type="hidden" name="team" value={team} />
              {/* One tap saves: a select plus a separate save button was easy to leave unsaved. */}
              <div
                className="area-state-choice"
                role="group"
                aria-label="Cambiar estado"
              >
                {areaStates.map((s) => {
                  // The database rejects «Lista» with necesaria tasks pending.
                  const blocked = s === "ready" && s !== state && missing > 0;
                  return (
                    <SubmitButton
                      key={s}
                      name="state"
                      value={s}
                      variant="outline"
                      aria-pressed={s === state}
                      disabled={s === state || blocked}
                      data-blocked={blocked || undefined}
                      aria-describedby={blocked ? "state-blocked" : undefined}
                    >
                      {stateLabel(s)}
                    </SubmitButton>
                  );
                })}
              </div>
              {state !== "ready" && missing > 0 && (
                <p className="muted" id="state-blocked">
                  Para marcarlo «Lista»{" "}
                  {missing === 1
                    ? "falta 1 tarea necesaria."
                    : `faltan ${missing} tareas necesarias.`}
                </p>
              )}
            </form>
          ) : (
            <p className="muted">
              {mine.length
                ? "Lo cambia la persona responsable del equipo; vos marcás tus tareas."
                : "Lo cambia la persona responsable del equipo."}
            </p>
          )}
        </section>
        {prepLink && (
          <TapList label="Preparación">
            <TapRow href={prepLink.href} title={prepLink.title} />
          </TapList>
        )}
        <AreaTasks
          meeting={meeting}
          team={team}
          production={production}
          tasks={tasks}
          canManage={canManage}
          canCancel={canCancel}
          cancelled={cancelled}
          deleted={deleted}
          proposable={proposable}
          candidates={candidates}
        />
        <AreaProposals
          meeting={meeting}
          team={team}
          proposals={proposals}
          canPropose={canPropose}
        />
      </WideWrap>
      <WideWrap className="team-desk-notes">
        <BlockIndications
          meeting={meeting}
          team={team}
          blocks={blocks}
          indications={indications}
          canManage={canManage}
          savedBlock={savedBlock}
        />
        {whoCan}
      </WideWrap>
    </>
  );
}

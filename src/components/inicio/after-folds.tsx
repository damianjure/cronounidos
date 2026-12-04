import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  acknowledgeWelcome,
  dismissFirstSteps,
} from "@/app/(interno)/inicio/actions";
import { ChipPill } from "@/components/status-pill";
import { SubmitButton } from "@/components/submit-button";
import { TapList, TapRow } from "@/components/tap-row";
import type { areaOverviewSchema, myOpenTasksSchema } from "@/lib/area-prep";
import { dateLabel } from "@/lib/date-label";
import { areaChip, areasReady } from "@/lib/home-admin";
import type { onboardingSteps } from "@/lib/onboarding";
import { answerChip } from "@/lib/status-chip";
import { LEVEL_LABEL, SPECIAL_LABEL, type Welcome } from "@/lib/welcome";

export function SetupSteps({
  steps,
}: {
  steps: ReturnType<typeof onboardingSteps>;
}) {
  return (
    <ol className="setup-steps">
      {steps.map((step) => (
        <li key={step.label}>
          <Link href={step.href}>
            {step.label}
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function FirstStepsFold({
  steps,
  total,
  personal,
}: {
  steps: ReturnType<typeof onboardingSteps>;
  total: number;
  personal: boolean;
}) {
  return (
    <details className="panel home-setup">
      <summary>
        <span>
          Primeros pasos{" "}
          <span className="muted">
            · {total - steps.length} de {total} listos
          </span>
        </span>
      </summary>
      <SetupSteps steps={steps} />
      {personal && (
        <form action={dismissFirstSteps}>
          <SubmitButton variant="ghost">Ocultar</SubmitButton>
        </form>
      )}
    </details>
  );
}

/** First entry: who the account is and where to start. Folded: nothing urgent. */
export function WelcomeFold({
  card,
  steps,
}: {
  card: Welcome;
  steps: ReturnType<typeof onboardingSteps>;
}) {
  return (
    <details className="panel home-setup">
      <summary>
        <span>Tu cuenta está lista</span>
      </summary>
      {card.special && <p>Rol: {SPECIAL_LABEL[card.special]}</p>}
      {card.areas.length > 0 ? (
        <ul className="welcome-areas">
          {card.areas.map((a) => (
            <li key={a.team} className="pill">
              {a.team} · {LEVEL_LABEL[a.level]}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Sin equipo asignado.</p>
      )}
      {steps.length > 0 && <SetupSteps steps={steps} />}
      <form action={acknowledgeWelcome}>
        <SubmitButton variant="outline">Ocultar</SubmitButton>
      </form>
    </details>
  );
}

export function TeamsFold({
  areas,
  meetingId,
  open,
}: {
  areas: ReturnType<typeof areaOverviewSchema.parse> | null;
  /** The meeting the states belong to; each team opens its work there. */
  meetingId?: string;
  open?: boolean;
}) {
  const { ready, total } = areasReady(areas ?? []);
  return (
    <section
      className="panel home-fold home-flat home-areas"
      aria-labelledby="areas-title"
    >
      <details open={!areas || open || undefined}>
        <summary>
          <h3 id="areas-title">
            {total > 0 ? `Equipos · ${ready} de ${total} listos` : "Equipos"}
          </h3>
        </summary>
        {areas && meetingId ? (
          <TapList label="Equipos">
            {areas.map((area) => (
              <TapRow
                key={area.teamId}
                href={`/mi-area?area=${area.teamId}&meeting=${meetingId}`}
                title={areaChip(area)}
                trail={
                  area.state === "not_involved" ? (
                    <span className="muted">No interviene</span>
                  ) : (
                    <ChipPill
                      chip={
                        area.state === "ready"
                          ? { tone: "ok", icon: "check", label: "Listo" }
                          : answerChip("pending")
                      }
                    />
                  )
                }
              />
            ))}
          </TapList>
        ) : (
          <p className="muted" role="status">
            No pudimos cargar el estado de los equipos. Probá de nuevo en un
            rato.
          </p>
        )}
      </details>
    </section>
  );
}

export function MyTasksFold({
  myTasks,
}: {
  myTasks: ReturnType<typeof myOpenTasksSchema.parse>;
}) {
  return (
    <section
      className="panel home-fold home-flat"
      aria-labelledby="my-tasks-title"
    >
      <details>
        <summary>
          <h3 id="my-tasks-title">Tus tareas · {myTasks.length}</h3>
        </summary>
        <TapList label="Tus tareas">
          {myTasks.map((t) => (
            <TapRow
              key={t.taskId}
              href={`/mi-area?area=${t.teamId}&meeting=${t.meetingId}`}
              title={t.title}
              detail={`${t.required ? "Necesaria" : "Opcional"} · ${t.teamName} · ${t.meetingTitle}${t.dueDate ? ` · fecha límite ${dateLabel(t.dueDate)}` : ""}`}
              trail={
                t.overdue ? (
                  <span className="pill" data-tone="alert">
                    Vencida
                  </span>
                ) : null
              }
            />
          ))}
        </TapList>
      </details>
    </section>
  );
}

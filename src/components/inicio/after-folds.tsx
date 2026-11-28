import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { dismissFirstSteps } from "@/app/(interno)/inicio/actions";
import { SubmitButton } from "@/components/submit-button";
import type { areaOverviewSchema, myOpenTasksSchema } from "@/lib/area-prep";
import { dateLabel } from "@/lib/date-label";
import { areaChip } from "@/lib/home-admin";
import type { onboardingSteps } from "@/lib/onboarding";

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

export function TeamsFold({
  areas,
}: {
  areas: ReturnType<typeof areaOverviewSchema.parse> | null;
}) {
  return (
    <section
      className="panel home-fold home-flat home-areas"
      aria-labelledby="areas-title"
    >
      <details open={!areas || undefined}>
        <summary>
          <h3 id="areas-title">Equipos</h3>
        </summary>
        {areas ? (
          <ul className="home-chips">
            {areas.map((area) => (
              <li key={area.teamId} className="pill">
                {areaChip(area)}
              </li>
            ))}
          </ul>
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
        <ul className="member-list">
          {myTasks.map((t) => (
            <li key={t.taskId}>
              <strong>{t.title}</strong>{" "}
              <span className="pill">
                {t.required ? "Necesaria" : "Opcional"}
              </span>{" "}
              {t.overdue && (
                <span className="pill" data-tone="alert">
                  Vencida
                </span>
              )}
              <p className="muted">
                {t.teamName} · {t.meetingTitle}
                {t.dueDate ? ` · fecha límite ${dateLabel(t.dueDate)}` : ""}
              </p>
              <Link
                className="link-action"
                href={`/mi-area?area=${t.teamId}&meeting=${t.meetingId}`}
              >
                Ver la tarea
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

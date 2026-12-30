import Link from "next/link";
import { StatusPill } from "@/components/status-pill";
import { firstName } from "@/lib/home-admin";
import type { StepDown } from "@/lib/live/step-downs";

/** «No puedo seguir» in a running meeting: the replacement is chosen in Personas. */
export function StepDownCard({ step }: { step: StepDown }) {
  return (
    <section
      className="panel grid gap-3"
      aria-labelledby={`vivo-${step.id}`}
      data-testid="bandeja-step-down"
    >
      <p>
        <StatusPill tone="bad" icon="alert">
          Ahora
        </StatusPill>
      </p>
      <div>
        <h2 id={`vivo-${step.id}`}>
          {firstName(step.personName) ?? "Una persona"} no puede seguir
        </h2>
        <p className="muted">
          {step.teamName} · {step.roleName} · {step.title}. El puesto está sin
          cubrir.
        </p>
      </div>
      <Link
        className="button button-primary"
        href={`/cronograma/${step.meetingId}/personas?reemplazos=1#reemplazos`}
      >
        Elegir reemplazo
      </Link>
    </section>
  );
}

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  acknowledgeWelcome,
  dismissFirstSteps,
} from "@/app/(interno)/inicio/actions";
import { SubmitButton } from "@/components/submit-button";
import type { onboardingSteps } from "@/lib/onboarding";
import { LEVEL_LABEL, SPECIAL_LABEL, type Welcome } from "@/lib/welcome";

function SetupSteps({ steps }: { steps: ReturnType<typeof onboardingSteps> }) {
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
            <li key={a.team} className="st st-wrap">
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

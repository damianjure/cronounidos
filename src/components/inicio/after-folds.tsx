import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { dismissFirstSteps } from "@/app/(interno)/inicio/actions";
import { SubmitButton } from "@/components/submit-button";
import type { onboardingSteps } from "@/lib/onboarding";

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

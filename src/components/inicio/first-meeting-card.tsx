import Link from "next/link";
import { dismissFirstSteps } from "@/app/(interno)/inicio/actions";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { dateLabel } from "@/lib/date-label";
import type { loadFirstMeeting } from "@/lib/first-meeting-read";

export function FirstMeetingCard({
  card,
}: {
  card: NonNullable<Awaited<ReturnType<typeof loadFirstMeeting>>>;
}) {
  return (
    <div className="panel first-meeting">
      <h3>Tu primera reunión</h3>
      <p className="muted">
        {dateLabel(card.date)} · {card.time}
        {card.isDraft && " · Borrador"}
      </p>
      <ul className="member-list">
        {card.steps.map((step) => (
          <li key={step.name} className="first-meeting-step">
            <span>
              <strong>{step.name}</strong>
              <small className="muted">{step.detail}</small>
            </span>
            <span
              className="pill"
              data-tone={step.done ? "success" : undefined}
            >
              {step.done ? "✓ Listo" : "Falta"}
            </span>
          </li>
        ))}
      </ul>
      <Button asChild>
        <Link href={card.action.href}>{card.action.label}</Link>
      </Button>
      <form action={dismissFirstSteps}>
        <SubmitButton variant="ghost">Terminar después</SubmitButton>
      </form>
    </div>
  );
}

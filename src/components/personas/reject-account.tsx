import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { suspendMember } from "@/app/(interno)/administracion/actions";

/** «Rechazar» a new account, the same in «Por aprobar» and in its ficha. */
export function RejectAccount({
  orgId,
  userId,
  name,
  className,
}: {
  orgId: string;
  userId: string;
  name: string;
  className?: string;
}) {
  return (
    <ConfirmForm
      action={suspendMember}
      confirm={{
        title: `¿Rechazar a ${name}?`,
        description:
          "La cuenta queda sin acceso. Podés volver a aprobarla más adelante desde su ficha.",
        confirmLabel: "Rechazar",
      }}
    >
      <input type="hidden" name="orgId" value={orgId} />
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="ret" value="/personas?view=por-aprobar" />
      <SubmitButton variant="outline" className={className}>
        Rechazar
      </SubmitButton>
    </ConfirmForm>
  );
}

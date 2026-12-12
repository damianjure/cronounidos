import Link from "next/link";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { TeamRequestInbox } from "@/components/team-request-inbox";
import { PersonRequestInbox } from "@/components/personas/person-request-inbox";
import { suspendMember } from "@/app/(interno)/administracion/actions";
import { fichaPath } from "@/lib/personas-tabs";
import type { PendingAccount, PorAprobarData } from "@/lib/por-aprobar";

const REJECT_NOTE =
  "La cuenta queda sin acceso. Podés volver a aprobarla más adelante desde su ficha.";

function AccountRow({
  account,
  orgId,
  reject,
}: {
  account: PendingAccount;
  orgId: string;
  reject: boolean;
}) {
  return (
    <li key={account.userId} className="member-row">
      <strong>{account.name}</strong>
      <p className="muted">{account.email || "Correo no disponible"}</p>
      <div className="toolbar">
        <Link
          className="button button-primary"
          href={fichaPath(account.personId, account.userId)}
        >
          Revisar
        </Link>
        {reject && (
          <ConfirmForm
            action={suspendMember}
            confirm={{
              title: `¿Rechazar a ${account.name}?`,
              description: REJECT_NOTE,
              confirmLabel: "Rechazar",
            }}
          >
            <input type="hidden" name="orgId" value={orgId} />
            <input type="hidden" name="userId" value={account.userId} />
            <input
              type="hidden"
              name="ret"
              value="/personas?view=por-aprobar"
            />
            <SubmitButton variant="outline">Rechazar</SubmitButton>
          </ConfirmForm>
        )}
      </div>
    </li>
  );
}

// «Por aprobar»: the first door in. «Revisar» opens the ficha, where the person
// of the directory and the team are chosen and the access is approved.
export function PorAprobar({
  data,
  orgId,
}: {
  data: Omit<PorAprobarData, "personRequests"> &
    Partial<Pick<PorAprobarData, "personRequests">>;
  orgId: string;
}) {
  const { pendingAccounts, unlinked, teamRequests } = data;
  const personRequests = data.personRequests ?? { rows: [], error: null };
  const empty =
    pendingAccounts.length === 0 &&
    teamRequests.rows.length === 0 &&
    !teamRequests.error &&
    !personRequests.rows.some((row) => row.status === "pending" && !row.mine);
  return (
    <>
      {(teamRequests.error || teamRequests.rows.length > 0) && (
        <TeamRequestInbox {...teamRequests} />
      )}
      <PersonRequestInbox {...personRequests} />
      <section className="panel" aria-label="Cuentas por aprobar">
        <h2>Cuentas por aprobar</h2>
        {pendingAccounts.length === 0 ? (
          <p className="muted">
            {empty ? "No hay nada por aprobar." : "No hay cuentas por aprobar."}
          </p>
        ) : (
          <ul className="member-list">
            {pendingAccounts.map((account) => (
              <AccountRow
                key={account.userId}
                account={account}
                orgId={orgId}
                reject
              />
            ))}
          </ul>
        )}
      </section>
      {unlinked.length > 0 && (
        <section className="panel" aria-label="Cuentas sin persona vinculada">
          <h2>Cuentas sin persona vinculada</h2>
          <ul className="member-list">
            {unlinked.map((account) => (
              <AccountRow
                key={account.userId}
                account={account}
                orgId={orgId}
                reject={false}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

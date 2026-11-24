import { redirect } from "next/navigation";
import { confirmLink } from "@/app/auth/actions";
import { SubmitButton } from "@/components/submit-button";
import { CONFIRM_COPY, parseConfirmLink } from "@/lib/confirm-link";

// The address carries a one-time token: keep it out of search results and out
// of the Referer header of anything this page loads.
export const metadata = {
  title: "Confirmar enlace",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ConfirmLink({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const link = parseConfirmLink(params.token_hash, params.type);
  if (!link) redirect("/ingresar?error=enlace");
  const copy = CONFIRM_COPY[link.type];
  return (
    <section className="panel auth-form">
      <h1>{copy.title}</h1>
      <p className="muted" style={{ marginTop: 12 }}>
        {copy.text}
      </p>
      <form action={confirmLink}>
        <input type="hidden" name="token_hash" value={link.tokenHash} />
        <input type="hidden" name="type" value={link.type} />
        <SubmitButton pendingText="Verificando…">{copy.button}</SubmitButton>
      </form>
      <p className="muted">¿No fuiste vos? Podés ignorar este mensaje.</p>
    </section>
  );
}

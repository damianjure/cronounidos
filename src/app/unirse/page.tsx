import Link from "next/link";
import { cookies } from "next/headers";
import { accessContext } from "@/lib/auth";
import { LINK_COOKIE, isLinkToken, linkJoinMessage } from "@/lib/invitations";
import { joinRoleLabel } from "@/lib/qr-invitation";
import { SubmitButton } from "@/components/submit-button";
import { serverClient } from "@/lib/supabase/server";
import { dismissLink, joinTeam, rememberLink } from "./actions";

// Session-dependent: never frozen at build time.
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Unirme a un equipo",
  referrer: "no-referrer" as const,
};

/**
 * Opening the link consumes nothing. A visitor who is not signed in only
 * keeps it while they sign in; a signed-in person sees what it is for and
 * confirms. Only that confirmation uses it.
 */
export default async function Join({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const saved = (await cookies()).get(LINK_COOKIE)?.value;
  const token = isLinkToken(params.t)
    ? params.t
    : isLinkToken(saved)
      ? saved
      : null;
  if (!token)
    return (
      <section className="panel auth-form">
        <h1>Enlace no válido</h1>
        <p className="muted">
          Este enlace no es válido. Revisá que esté completo o pedí uno nuevo a
          quien te invitó.
        </p>
        <Link href="/" className="button button-outline">
          Ver agenda pública
        </Link>
      </section>
    );
  const a = await accessContext();
  if (a.state === "anonymous" || a.state === "unconfigured")
    return (
      <section className="panel auth-form">
        <h1>Te invitaron a unirte a un equipo</h1>
        <p className="muted">
          Para continuar, ingresá o creá tu cuenta. Con Google entrás directo;
          con correo y contraseña tenés que confirmar tu correo. Abrir este
          enlace no te suma a nada todavía.
        </p>
        <form action={rememberLink}>
          <input type="hidden" name="token" value={token} />
          <SubmitButton name="to" value="ingresar" pendingText="Un momento…">
            Ingresar
          </SubmitButton>
          <SubmitButton
            name="to"
            value="registro"
            variant="outline"
            pendingText="Un momento…"
          >
            Crear cuenta
          </SubmitButton>
        </form>
      </section>
    );
  const peek = await (
    await serverClient()
  ).rpc("peek_member_link", {
    p_token: token,
  });
  const link = peek.data as {
    state?: string;
    team?: string;
    org?: string;
    level?: string;
    areaKey?: string | null;
  } | null;
  const state = peek.error ? "error" : (link?.state ?? "invalid");
  return (
    <section className="panel auth-form">
      <h1>Unirme a un equipo</h1>
      {params.r && (
        <p role="alert" className="form-message error">
          {linkJoinMessage(params.r)}
        </p>
      )}
      {state === "pending" ? (
        <>
          <p>
            Te invitaron a unirte al equipo <strong>{link?.team}</strong>
            {link?.org ? ` de ${link.org}` : ""} como{" "}
            {joinRoleLabel(link?.level, {
              name: link?.team ?? "",
              areaKey: link?.areaKey ?? null,
            })}
            . Este enlace sirve una sola vez.
          </p>
          <form action={joinTeam}>
            <input type="hidden" name="token" value={token} />
            <SubmitButton pendingText="Uniéndote…">
              Unirme al equipo
            </SubmitButton>
          </form>
        </>
      ) : (
        <p className="muted">
          {linkJoinMessage(state === "accepted" ? "used" : state)}
        </p>
      )}
      <form action={dismissLink}>
        <SubmitButton variant="outline" pendingText="Un momento…">
          {state === "pending" ? "Ahora no" : "Seguir"}
        </SubmitButton>
      </form>
    </section>
  );
}

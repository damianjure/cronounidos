import Link from "next/link";
import { OWN_HOME } from "@/lib/own-home";
import { cookies } from "next/headers";
import { appBaseUrl } from "@/lib/app-path";
import { accessContext } from "@/lib/auth";
import { LINK_COOKIE, isLinkToken, linkJoinMessage } from "@/lib/invitations";
import { joinRoleLabel } from "@/lib/qr-invitation";
import { SubmitButton } from "@/components/submit-button";
import { serverClient } from "@/lib/supabase/server";
import { dismissLink, joinAsPerson, joinTeam, rememberLink } from "./actions";

// Session-dependent: never frozen at build time.
export const dynamic = "force-dynamic";
const base = appBaseUrl(process.env.APP_URL);
export const metadata = {
  title: "Unirme a un equipo",
  // Next adds the base path (/crono) to the image on its own: only the origin.
  ...(base ? { metadataBase: new URL(new URL(base).origin) } : {}),
  referrer: "no-referrer" as const,
  // What a chat shows under the link: never the person, the team or the token.
  openGraph: {
    title: "Te invitaron a un equipo en Crono US",
    description: "Abrí el enlace para ingresar o crear tu cuenta.",
    siteName: "Crono US",
    locale: "es_AR",
    type: "website" as const,
  },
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
        <Link href={OWN_HOME} className="button button-outline">
          Ir a Inicio
        </Link>
      </section>
    );
  const a = await accessContext();
  // Without a session only the state of the link is read: a link that no
  // longer works says so before anybody creates an account.
  if (a.state === "anonymous") {
    const read = await (
      await serverClient()
    ).rpc("member_link_state", { p_token: token });
    const state = read.error ? null : (read.data as string | null);
    if (state && state !== "pending")
      return (
        <section className="panel auth-form">
          <h1>Unirme a un equipo</h1>
          <p className="muted">
            {linkJoinMessage(state === "accepted" ? "used" : state)}
          </p>
          <Link href={OWN_HOME} className="button button-outline">
            Ir a Inicio
          </Link>
        </section>
      );
  }
  if (a.state === "anonymous" || a.state === "unconfigured")
    return (
      <section className="panel auth-form">
        <h1>Te invitaron a unirte a un equipo</h1>
        <p className="muted">Ingresá o creá tu cuenta para seguir.</p>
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
          <SubmitButton
            name="to"
            value="conoce"
            variant="ghost"
            pendingText="Un momento…"
          >
            Conocé Crono US
          </SubmitButton>
        </form>
      </section>
    );
  // The database answers «suspended» for both: one that never had access was
  // refused, not suspended.
  const rejected = a.state === "pending" && a.membership === "rejected";
  const joinMessage = (reason: string) =>
    linkJoinMessage(reason === "suspended" && rejected ? "rejected" : reason);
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
    /** Only on a link made for one person: the name of that record. */
    person?: string;
  } | null;
  const state = peek.error ? "error" : (link?.state ?? "invalid");
  return (
    <section className="panel auth-form">
      <h1>Unirme a un equipo</h1>
      {params.r && (
        <p role="alert" className="form-message error mt-2!">
          {joinMessage(params.r)}
        </p>
      )}
      {state === "pending" && link?.person ? (
        <>
          <p className="mt-2!">
            Vas a entrar como <strong>{link.person}</strong>, en el equipo{" "}
            <strong>{link.team}</strong>
            {link.org ? ` de ${link.org}` : ""} como{" "}
            {joinRoleLabel(link.level, {
              name: link.team ?? "",
              areaKey: link.areaKey ?? null,
            })}
            . Este enlace sirve una sola vez.
          </p>
          <p className="muted mt-2!">
            Si no sos vos, no sigas: pedí tu propio enlace.
          </p>
          <form action={joinAsPerson}>
            <input type="hidden" name="token" value={token} />
            <SubmitButton pendingText="Entrando…">Sí, soy yo</SubmitButton>
          </form>
        </>
      ) : state === "pending" ? (
        <>
          <p className="mt-2!">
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
        <p className="muted mt-2!">
          {joinMessage(state === "accepted" ? "used" : state)}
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

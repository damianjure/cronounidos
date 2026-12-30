import Link from "next/link";
import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { requestAccess, requestAccountReview } from "@/app/auth/actions";
import { accessRequestOrgSlug } from "@/lib/access-request";
import { LogoutForm } from "@/components/logout-form";
import { SubmitButton } from "@/components/submit-button";
import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/avatar";
import { avatarUrls } from "@/lib/profile-photo";
import { profileCompletion } from "@/lib/profile";
import { serverClient } from "@/lib/supabase/server";
import { resumeMemberLink } from "@/lib/auth-pages";
// Session-dependent pages must not freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export const metadata = { title: "Acceso pendiente" };

export default async function Pending({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await accessContext();
  const query = await searchParams;
  const review = query.revision;
  const reviewError = query.error === "revision";
  if (a.state === "approved") redirect("/inicio");
  if (a.state === "anonymous") redirect("/ingresar");
  // A suspended or refused account is not «waiting for approval»: it gets its own screen
  // with no request button, and never claims an invitation (nothing here may
  // reactivate it). It can ask for a review and sign out.
  const rejected = a.state === "pending" && a.membership === "rejected";
  if (a.state === "pending" && (rejected || a.membership === "suspended"))
    return (
      <section className="panel auth-form pending-account">
        <h1>
          {rejected ? "No aprobaron tu cuenta" : "Tu cuenta está suspendida"}
        </h1>
        {a.user.email && <p className="muted">{a.user.email}</p>}
        <p>
          {rejected
            ? "Admin revisó tu pedido y no lo aprobó. Nunca llegaste a tener acceso. Si creés que es un error, pedí que lo revisen."
            : "No podés entrar por ahora. Admin suspendió el acceso. Hablá con tu responsable de equipo o con Admin."}
        </p>
        {review === "enviada" && (
          <p className="notice" role="status">
            Listo: Admin va a ver tu pedido.{" "}
            {rejected
              ? "Si la aprueba, vas a poder entrar."
              : "Cuando lo revise, si corresponde, vas a poder entrar de nuevo."}
          </p>
        )}
        {review === "ya" && (
          <p className="notice" role="status">
            Ya avisamos a Admin hoy. Probá de nuevo mañana si no hay novedades.
          </p>
        )}
        {reviewError && (
          <p role="alert" className="form-message error">
            No se pudo enviar el pedido. Reintentá.
          </p>
        )}
        <form action={requestAccountReview}>
          <SubmitButton pendingText="Enviando…">
            Pedir que revisen mi caso
          </SubmitButton>
        </form>
        <LogoutForm>
          <SubmitButton variant="ghost" className="auth-logout">
            Cerrar sesión
          </SubmitButton>
        </LogoutForm>
      </section>
    );
  await resumeMemberLink();
  // First entry: the data the sign-in did not bring, before asking for access.
  let own: {
    first_name?: string | null;
    last_name?: string | null;
    display_name?: string | null;
    phone?: string | null;
    avatar_path?: string | null;
    profile_completed_at?: string | null;
  } | null = null;
  let photo: string | undefined;
  let invitationReason: string | undefined;
  if (a.state === "pending") {
    const client = await serverClient();
    // Someone with the right invited this email: if this is that very account
    // and its email is verified, the invitation is the approval (also for
    // Administración, V2 stage 3). Anything else (no invitation, another
    // email, expired, the inviter lost the right) stays pending,
    // and a failed or missing call never blocks the page.
    const claimed = await client.rpc("claim_my_invitation");
    invitationReason = claimed.error ? undefined : claimed.data?.reason;
    if (claimed.data?.approved === true) redirect("/inicio");
    ({ data: own } = await client
      .from("profiles")
      .select(
        "first_name,last_name,display_name,phone,avatar_path,profile_completed_at",
      )
      .eq("user_id", a.user.id)
      .maybeSingle());
    if (profileCompletion(own) === false) redirect("/completar-perfil");
    photo = (await avatarUrls(client, [own?.avatar_path])).get(
      own?.avatar_path ?? "",
    );
  }
  const params = query;
  const configured = accessRequestOrgSlug() !== null;
  // Asked just now, or on an earlier visit (the membership is already pending).
  const requested =
    params.solicitado === "1" ||
    (a.state === "pending" && a.membership === "pending");
  return (
    <section className="panel auth-form pending-account">
      {/* The title never says «revisando» before the request exists: until
          then nobody sees this account in «Por aprobar». */}
      <h1>
        {requested
          ? "Estamos revisando tu cuenta"
          : configured
            ? "Falta pedir acceso"
            : "Tu cuenta todavía no tiene acceso"}
      </h1>
      {own?.profile_completed_at && a.state === "pending" && (
        <div className="profile-summary">
          <Avatar
            url={photo}
            initials={initials(
              own.first_name ?? "",
              own.last_name ?? "",
              own.display_name ?? "",
            )}
          />
          <div>
            <strong>{own.display_name}</strong>
            <span className="muted">
              {[a.user.email, own.phone].filter(Boolean).join(" · ")}
            </span>
          </div>
          <Link href="/completar-perfil" className="auth-edit">
            Editar
          </Link>
        </div>
      )}
      {/* One message: it does not promise an email, because approving an
          account sends none today (see PENDIENTES, «Registro»). */}
      <p>
        {requested
          ? "Admin tiene que aprobarla. Cuando lo haga, ya podés entrar."
          : configured
            ? "Admin tiene que aprobar tu cuenta. Pedí acceso y, cuando lo haga, ya podés entrar."
            : "Admin tiene que aprobar tu cuenta para que puedas entrar."}
      </p>
      {!configured || params.error === "configuracion" ? (
        <p role="status" className="form-message">
          Todavía no podemos enviar tu solicitud. Escribile a tu líder y puede
          invitarte.
        </p>
      ) : (
        params.error && (
          <p role="alert" className="form-message error">
            No se pudo solicitar acceso. Reintentá.
          </p>
        )
      )}
      {invitationReason === "expired" && (
        <p className="notice" role="status">
          Esta invitación venció. Pedí una nueva a quien te invitó, o pedí
          acceso y Admin lo revisa.
        </p>
      )}
      {invitationReason === "needs_admin" && (
        <p className="notice" role="status">
          Esta invitación necesita a Admin.
        </p>
      )}
      {invitationReason === "inviter_revoked" && (
        <p className="notice" role="status">
          Quien te invitó ya no puede dar este acceso. Pedí una invitación
          nueva.
        </p>
      )}
      {invitationReason === "identity_conflict" && (
        <p className="notice" role="status">
          Tu cuenta ya está vinculada a otra persona. Hablá con Admin.
        </p>
      )}
      {params.perfil && (
        <p role="status" className="form-message">
          {requested
            ? "Datos guardados."
            : "Datos guardados. Ahora pedí acceso para que Admin apruebe tu cuenta."}
        </p>
      )}
      {params.foto && (
        <p role="status" className="form-message">
          No pudimos traer tu foto. Podés seguir sin ella y agregarla después en
          «Mis datos».
        </p>
      )}
      {configured && !requested && (
        <form action={requestAccess}>
          <SubmitButton>Solicitar acceso</SubmitButton>
        </form>
      )}
      <LogoutForm>
        <SubmitButton variant="ghost" className="auth-logout">
          Cerrar sesión
        </SubmitButton>
      </LogoutForm>
    </section>
  );
}

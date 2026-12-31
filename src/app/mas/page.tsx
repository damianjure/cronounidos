import { accessContext, enforceProfileGate } from "@/lib/auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { PATH_HEADER, signInUrl } from "@/lib/session-expired";
import Link from "next/link";
import { BookOpen, ChevronRight, MessageCircle, Route } from "lucide-react";
import { AccountAvatar } from "@/components/account-avatar";
import { LinkProgress } from "@/components/link-progress";
import { SubmitButton } from "@/components/submit-button";
import { LogoutForm } from "@/components/logout-form";
import { RowIcon, TapList, TapRow } from "@/components/tap-row";
import { loadMoreCounts, roleLine, type MoreCounts } from "@/lib/more-counts";
import { loadNavContext } from "@/lib/nav-context";
import { menuGroups, navigationFor } from "@/lib/nav";
import { guidedTours } from "@/lib/guided-tours";
import { appPath } from "@/lib/app-path";
import { navIcons as icons } from "@/components/nav-icons";
import { supportWhatsappHref } from "@/lib/support-whatsapp";
import { permissionAsker } from "@/lib/permission-rpc";
export const metadata = { title: "Más" };

const detailFor = (key: string, counts: MoreCounts) =>
  key === "personas" && counts.personas
    ? `${counts.personas} por aprobar`
    : undefined;

export default async function More() {
  const access = await accessContext();
  if (access.state === "anonymous") {
    let target = "/ingresar";
    try {
      target = signInUrl((await headers()).get(PATH_HEADER), false);
    } catch {
      // Outside a request, keep the plain sign-in redirect.
    }
    redirect(target);
  }
  if (access.state === "pending") redirect("/pendiente");
  if (access.state === "approved") await enforceProfileGate(access);
  // The name is asked next to the roles: neither needs the other. A failed read
  // falls back to «Mi cuenta»: the name is only a courtesy.
  const nameRead =
    access.state === "approved"
      ? Promise.resolve()
          .then(() =>
            access.client
              .from("profiles")
              .select("display_name,first_name,last_name")
              .eq("user_id", access.user.id)
              .maybeSingle(),
          )
          .then(
            ({ data: p }) =>
              [p?.first_name, p?.last_name].filter(Boolean).join(" ") ||
              p?.display_name ||
              "",
          )
          .catch(() => "")
      : "";
  // U2: «Más» lists what the bottom bar does not show for this person's roles.
  // Unknown roles fall back to today's menu (visitors, failed lookups).
  const context =
    access.state === "approved"
      ? await loadNavContext(
          access.client,
          access.orgId,
          access.user.id,
          permissionAsker(access.client),
        )
      : null;
  const navigation = navigationFor(
    context,
    access.state === "approved" ? "approved" : "loading",
  );
  // The sidebar and «Más» share one grouping (menuGroups). Nothing here grants
  // access: each destination's page still decides who may open it.
  const more = navigation.more;
  const counts =
    access.state === "approved"
      ? await loadMoreCounts(
          access.client,
          access.orgId,
          access.user.id,
          context,
        ).catch(() => ({}) as MoreCounts)
      : ({} as MoreCounts);
  const name = await nameRead;
  const role = roleLine(context);
  const member = access.state === "approved";
  const supportHref = member ? supportWhatsappHref() : null;
  const tours = guidedTours(context);
  return (
    <>
      <div className="page-heading">
        <h1>Más</h1>
      </div>
      {access.state === "approved" && (
        <Link href="/cuenta" className="more-me">
          <AccountAvatar path="/mas" />
          <span className="more-me-text">
            <strong>{name || "Mi cuenta"}</strong>
            <small>{[role, "Mi cuenta"].filter(Boolean).join(" · ")}</small>
          </span>
          <ChevronRight
            size={18}
            aria-hidden="true"
            className="tap-row-arrow"
          />
          <LinkProgress />
        </Link>
      )}
      {menuGroups.map(({ title, keys }) => {
        // «Mi cuenta» is the header above.
        const links = more.filter(
          (l) => keys.includes(l.key) && l.key !== "cuenta",
        );
        if (!links.length) return null;
        return (
          <section key={title} className="more-in-sidebar">
            <h2 className="more-group-title">{title}</h2>
            <TapList label={title}>
              {links.map(({ key, href, label }) => {
                const Icon = icons[key];
                return (
                  <TapRow
                    key={key}
                    href={href}
                    title={label}
                    detail={detailFor(key, counts)}
                    lead={
                      <span className="tap-row-icon">
                        <Icon size={18} aria-hidden="true" />
                      </span>
                    }
                  />
                );
              })}
            </TapList>
          </section>
        );
      })}
      {member && (
        <section className="more-in-sidebar">
          <h2 className="more-group-title">Ayuda</h2>
          <TapList label="Ayuda">
            <li className="tap-row">
              <a href={appPath("/conoce?app")}>
                <RowIcon icon={BookOpen} />
                <span className="tap-row-text">
                  <strong>Conocé Crono US</strong>
                </span>
                <ChevronRight
                  size={18}
                  aria-hidden="true"
                  className="tap-row-arrow"
                />
              </a>
            </li>
            {tours.length > 0 && (
              <TapRow
                href={tours.length > 1 ? "/ayuda" : tours[0].href}
                title="Paso a paso"
                lead={<RowIcon icon={Route} />}
              />
            )}
            {supportHref && (
              <li className="tap-row">
                <a href={supportHref} target="_blank" rel="noreferrer">
                  <RowIcon icon={MessageCircle} />
                  <span className="tap-row-text">
                    <strong>Escribinos por WhatsApp</strong>
                  </span>
                  <ChevronRight
                    size={18}
                    aria-hidden="true"
                    className="tap-row-arrow"
                  />
                </a>
              </li>
            )}
          </TapList>
        </section>
      )}
      {access.state === "approved" && (
        <LogoutForm className="more-signout">
          <SubmitButton variant="ghost" className="more-signout-button">
            Cerrar sesión
          </SubmitButton>
        </LogoutForm>
      )}
    </>
  );
}

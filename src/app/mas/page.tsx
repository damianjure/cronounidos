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
import { isProducer, menuGroups, menuRoles, navigationFor } from "@/lib/nav";
import { welcomeSteps } from "@/lib/welcome-tour";
import { navIcons as icons } from "@/components/nav-icons";
import { helpGuideHref } from "@/lib/help-guide";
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
  // Both open outside the app; each one shows only with its address configured.
  const help = [
    {
      href: member ? helpGuideHref(context) : null,
      label: "Cómo se usa Crono US",
      Icon: BookOpen,
    },
    {
      href: member ? supportWhatsappHref() : null,
      label: "Escribinos por WhatsApp",
      Icon: MessageCircle,
    },
  ].flatMap(({ href, ...entry }) => (href ? [{ href, ...entry }] : []));
  // The team that the person prepares: its tour opens on its next meeting.
  const leads = context?.areas.find((area) => area.level === "responsible");
  // Each guided tour of the app that this account can follow.
  const tours = [
    context !== null &&
      welcomeSteps[menuRoles(context)[0]] && {
        href: "/inicio?recorrido=1",
        title: "Cómo moverte por la app",
      },
    context !== null &&
      isProducer(context) && {
        href: "/cronograma/nueva?recorrido=1",
        title: "Cómo crear una reunión",
      },
    context?.admin && {
      href: "/personas?view=equipos&recorrido=1",
      title: "Cómo cargar equipos",
    },
    leads && {
      href: `/mi-area?area=${leads.teamId}&recorrido=1`,
      title: "Cómo preparar tu equipo",
    },
  ].filter((entry) => !!entry);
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
      {(tours.length > 0 || help.length > 0) && (
        <section className="more-in-sidebar">
          <h2 className="more-group-title">Ayuda</h2>
          <TapList label="Ayuda">
            {tours.map((entry) => (
              <TapRow
                key={entry.href}
                {...entry}
                lead={<RowIcon icon={Route} />}
              />
            ))}
            {help.map(({ href, label, Icon }) => (
              <li key={label} className="tap-row">
                <a href={href} target="_blank" rel="noreferrer">
                  <span className="tap-row-icon">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="tap-row-text">
                    <strong>{label}</strong>
                  </span>
                  <ChevronRight
                    size={18}
                    aria-hidden="true"
                    className="tap-row-arrow"
                  />
                </a>
              </li>
            ))}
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

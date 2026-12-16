import { accessContext, enforceProfileGate } from "@/lib/auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { PATH_HEADER, signInUrl } from "@/lib/session-expired";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AccountAvatar } from "@/components/account-avatar";
import { LinkProgress } from "@/components/link-progress";
import { SubmitButton } from "@/components/submit-button";
import { LogoutForm } from "@/components/logout-form";
import { TapList, TapRow } from "@/components/tap-row";
import { loadMoreCounts, roleLine, type MoreCounts } from "@/lib/more-counts";
import { loadNavContext } from "@/lib/nav-context";
import { menuGroups, navigationFor } from "@/lib/nav";
import { Bell } from "lucide-react";
import { navIcons as icons } from "@/components/nav-icons";
import { permissionAsker } from "@/lib/permission-rpc";
export const metadata = { title: "Más" };

const detailFor = (key: string, counts: MoreCounts) =>
  key === "personas" && counts.personas
    ? `${counts.personas} por aprobar`
    : undefined;
const badgeFor = (key: string, counts: MoreCounts) =>
  key === "notas" ? counts.notas : undefined;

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
  let name = "";
  if (access.state === "approved") {
    try {
      const { data: p } = await access.client
        .from("profiles")
        .select("display_name,first_name,last_name")
        .eq("user_id", access.user.id)
        .maybeSingle();
      name =
        [p?.first_name, p?.last_name].filter(Boolean).join(" ") ||
        p?.display_name ||
        "";
    } catch {
      // The header falls back to «Mi cuenta»: the name is only a courtesy.
    }
  }
  const role = roleLine(context);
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
        // «Mi cuenta» is the header above; «Avisos» has no menu entry
        // of its own (the bell opens it): «Más» keeps it with the account group.
        const links = more.filter(
          (l) => keys.includes(l.key) && l.key !== "cuenta",
        );
        const withNotices = title === "Cuenta" && access.state === "approved";
        if (!links.length && !withNotices) return null;
        return (
          <section key={title} className="more-in-sidebar">
            <h2 className="more-group-title">{title}</h2>
            <TapList label={title}>
              {links.map(({ key, href, label }) => {
                const Icon = icons[key];
                const badge = badgeFor(key, counts);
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
                    trail={
                      badge ? (
                        <span
                          className="more-count"
                          aria-label={`${badge} sin leer`}
                        >
                          {badge}
                        </span>
                      ) : undefined
                    }
                  />
                );
              })}
              {withNotices && (
                <TapRow
                  href="/avisos"
                  title="Avisos"
                  lead={
                    <span className="tap-row-icon">
                      <Bell size={18} aria-hidden="true" />
                    </span>
                  }
                />
              )}
            </TapList>
          </section>
        );
      })}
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

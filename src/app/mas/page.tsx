import { accessContext } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LinkProgress } from "@/components/link-progress";
import { SubmitButton } from "@/components/submit-button";
import { LogoutForm } from "@/components/logout-form";
import { loadNavContext } from "@/lib/nav-context";
import { menuGroups, navigationFor } from "@/lib/nav";
import { Bell } from "lucide-react";
import { navIcons as icons } from "@/components/nav-icons";
export const metadata = { title: "Más" };

export default async function More() {
  const access = await accessContext();
  if (access.state === "anonymous") redirect("/ingresar");
  if (access.state === "pending") redirect("/pendiente");
  // U2: «Más» lists what the bottom bar does not show for this person's roles.
  // Unknown roles fall back to today's menu (visitors, failed lookups).
  const context =
    access.state === "approved"
      ? await loadNavContext(access.client, access.orgId, access.user.id)
      : null;
  const navigation = navigationFor(
    context,
    access.state === "approved" ? "approved" : "loading",
  );
  // The sidebar and «Más» share one grouping (menuGroups). Nothing here grants
  // access: each destination's page still decides who may open it.
  const more = navigation.more;
  return (
    <>
      <div className="page-heading">
        <h1>Más</h1>
      </div>
      {menuGroups.map(({ title, keys }) => {
        const links = more.filter((l) => keys.includes(l.key));
        // «Notificaciones» has no menu entry of its own (the bell opens it): «Más»
        // keeps it next to «Mi cuenta».
        const withNotices = title === "Cuenta" && access.state === "approved";
        if (!links.length && !withNotices) return null;
        return (
          <section key={title} className="more-in-sidebar">
            <h2 className="more-group-title">{title}</h2>
            <nav className="more-links" aria-label={title}>
              {links.map(({ key, href, label }) => {
                const Icon = icons[key];
                return (
                  <Link key={key} href={href}>
                    <Icon />
                    {label}
                    <LinkProgress />
                  </Link>
                );
              })}
              {withNotices && (
                <Link href="/avisos">
                  <Bell />
                  Notificaciones
                  <LinkProgress />
                </Link>
              )}
            </nav>
          </section>
        );
      })}
      {access.state === "approved" && (
        <p className="muted more-account">{access.user.email}</p>
      )}
      {access.state === "approved" && (
        <LogoutForm className="more-signout">
          <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
        </LogoutForm>
      )}
    </>
  );
}

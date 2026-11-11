import { accessContext } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LinkProgress } from "@/components/link-progress";
import { SubmitButton } from "@/components/submit-button";
import { LogoutForm } from "@/components/logout-form";
import { loadNavContext } from "@/lib/nav-context";
import { navigationFor, type NavKey } from "@/lib/nav";
import { Bell, CalendarDays, House, UserRound } from "lucide-react";
import { navIcons as icons } from "@/components/nav-icons";
// Every NavKey sits in exactly one group; «Tu cuenta» stays last.
const moreGroups: { title: string; keys: NavKey[] }[] = [
  {
    title: "Reuniones",
    keys: [
      "inicio",
      "enVivo",
      "proxima",
      "cronograma",
      "calendario",
      "confirmaciones",
      "miArea",
    ],
  },
  {
    title: "Música y pedidos",
    keys: ["canciones", "repertorio", "pedidos", "notas"],
  },
  { title: "Personas", keys: ["personas", "disponibilidad", "feedback"] },
  { title: "Administración", keys: ["administracion", "configuracion"] },
];
export const metadata = { title: "Más" };

export default async function More() {
  const access = await accessContext();
  if (access.state === "anonymous") redirect("/");
  if (access.state === "pending") redirect("/pendiente");
  // U2: «Más» lists what the bottom bar does not show for this person's roles.
  // Unknown roles fall back to today's menu (visitors, failed lookups).
  const context =
    access.state === "approved"
      ? await loadNavContext(access.client, access.orgId, access.user.id)
      : null;
  const more = navigationFor(
    context,
    access.state === "approved" ? "approved" : "loading",
  ).more;
  // Inicio no longer lists these; keep them one tap away for every role.
  const everywhere = navigationFor(
    context,
    access.state === "approved" ? "approved" : "loading",
  ).all;
  // Personas is not here: navigationFor already lists it for the roles that may
  // open it, and the others must not be offered a page they cannot use.
  const extraLinks = [
    {
      key: "confirmaciones" as const,
      href: "/confirmaciones",
      label: "Confirmaciones",
      Icon: icons.confirmaciones,
    },
  ].filter(
    ({ key }) =>
      access.state === "approved" &&
      !everywhere.some((entry) => entry.key === key),
  );
  // Links the bottom bar and sidebar never list still belong to their group,
  // not to «Tu cuenta».
  return (
    <>
      <div className="page-heading">
        <h1>Más</h1>
      </div>
      {moreGroups.map(({ title, keys }) => {
        const links = [
          ...more.filter((l) => keys.includes(l.key)),
          ...extraLinks
            .filter((l) => keys.includes(l.key))
            .map(({ key, href, label }) => ({ key, href, label })),
        ];
        if (!links.length) return null;
        // Without «Administración» the group only holds the person's settings.
        const heading =
          title === "Administración" &&
          !links.some((l) => l.key === "administracion")
            ? "Ajustes"
            : title;
        return (
          <section key={title} className="more-in-sidebar">
            <h2 className="more-group-title">{heading}</h2>
            <nav className="more-links" aria-label={heading}>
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
            </nav>
          </section>
        );
      })}
      <h2 className="more-group-title">Tu cuenta</h2>
      <nav className="more-links" aria-label="Tu cuenta">
        {access.state === "approved" && (
          <Link href="/completar-perfil">
            <UserRound />
            Mis datos
            <LinkProgress />
          </Link>
        )}
        <Link href="/avisos">
          <Bell />
          Avisos
          <LinkProgress />
        </Link>
        <Link href="/inicio">
          <House />
          Mi espacio
          <LinkProgress />
        </Link>
        <Link href="/">
          <CalendarDays />
          Agenda pública
          <LinkProgress />
        </Link>
      </nav>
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

import { accessContext } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LinkProgress } from "@/components/link-progress";
import { SubmitButton } from "@/components/submit-button";
import { LogoutForm } from "@/components/logout-form";
import { loadNavContext } from "@/lib/nav-context";
import { navigationFor, type NavKey } from "@/lib/nav";
import {
  Settings,
  Users,
  ShieldCheck,
  LogIn,
  CalendarDays,
  MessageSquare,
  Music2,
  Bell,
  CalendarX,
  ClipboardList,
  Inbox,
  LayoutList,
  Radio,
  CalendarClock,
  ListMusic,
  KeyRound,
} from "lucide-react";
const icons: Record<NavKey, typeof Settings> = {
  inicio: LogIn,
  miArea: ClipboardList,
  enVivo: Radio,
  proxima: CalendarClock,
  cronograma: LayoutList,
  calendario: CalendarDays,
  personas: Users,
  confirmaciones: ShieldCheck,
  canciones: Music2,
  repertorio: ListMusic,
  pedidos: Inbox,
  disponibilidad: CalendarX,
  feedback: MessageSquare,
  administracion: KeyRound,
  configuracion: Settings,
};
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
  { title: "Música y pedidos", keys: ["canciones", "repertorio", "pedidos"] },
  { title: "Personas", keys: ["personas", "disponibilidad", "feedback"] },
  { title: "Administración", keys: ["administracion", "configuracion"] },
];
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
  return (
    <>
      <div className="page-heading">
        <h1>Más</h1>
      </div>
      {moreGroups.map(({ title, keys }) => {
        const links = more.filter((l) => keys.includes(l.key));
        if (!links.length) return null;
        return (
          <section key={title}>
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
            </nav>
          </section>
        );
      })}
      <h2 className="more-group-title">Tu cuenta</h2>
      <nav className="more-links" aria-label="Tu cuenta">
        <Link href="/avisos">
          <Bell />
          Avisos
          <LinkProgress />
        </Link>
        <Link href="/inicio">
          <LogIn />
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
        <LogoutForm className="more-signout">
          <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
        </LogoutForm>
      )}
    </>
  );
}

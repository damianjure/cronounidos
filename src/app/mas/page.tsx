import { accessContext } from "@/lib/auth";
import Link from "next/link";
import { LinkProgress } from "@/components/link-progress";
import { SubmitButton } from "@/components/submit-button";
import { signOut } from "@/app/auth/actions";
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
} from "lucide-react";
export default async function More() {
  const access = await accessContext();
  const admin =
    access.state === "approved"
      ? await access.client.rpc("has_permission", {
          p_org: access.orgId,
          p_permission: "administer",
          p_team: null,
        })
      : { data: false, error: null };
  if (admin.error)
    throw new Error("No se pudieron verificar los destinos disponibles.");
  return (
    <>
      <div className="page-heading">
        <h1>Más</h1>
      </div>
      <nav className="more-links" aria-label="Más opciones">
        <Link href="/canciones">
          <Music2 />
          Biblioteca de canciones
          <LinkProgress />
        </Link>
        <Link href="/personas">
          <Users />
          Personas y equipos
          <LinkProgress />
        </Link>
        <Link href="/avisos">
          <Bell />
          Avisos
          <LinkProgress />
        </Link>
        <Link href="/disponibilidad">
          <CalendarX />
          Mi disponibilidad
          <LinkProgress />
        </Link>
        <Link href="/confirmaciones">
          <ShieldCheck />
          Confirmaciones
          <LinkProgress />
        </Link>
        <Link href="/feedback">
          <MessageSquare />
          Mi feedback
          <LinkProgress />
        </Link>
        {admin.data && (
          <Link href="/administracion">
            <ShieldCheck />
            Administración
            <LinkProgress />
          </Link>
        )}
        <Link href="/configuracion">
          <Settings />
          Configuración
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
      {(access.state === "approved" || access.state === "pending") && (
        <form action={signOut} className="more-signout">
          <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
        </form>
      )}
    </>
  );
}

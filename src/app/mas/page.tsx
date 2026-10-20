import Link from "next/link";
import { LinkProgress } from "@/components/link-progress";
import {
  Settings,
  Users,
  ShieldCheck,
  LogIn,
  CalendarDays,
  MessageSquare,
  Music2,
} from "lucide-react";
export default function More() {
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
        <Link href="/administracion">
          <ShieldCheck />
          Administración
          <LinkProgress />
        </Link>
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
    </>
  );
}

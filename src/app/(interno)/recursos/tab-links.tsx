import Link from "next/link";
import {
  RECURSOS_TAB_LABEL,
  recursosHref,
  recursosTabs,
  type RecursosTab,
} from "./tabs";

/**
 * La tira de pestañas de «Recursos». Solo dibuja las que la persona tiene: la de
 * Contenidos reutilizables no se asoma si no coordina, así no promete una pantalla
 * que le va a negar el acceso.
 */
export function RecursosTabs({
  current,
  canCoordinate,
}: {
  current: RecursosTab;
  canCoordinate: boolean;
}) {
  return (
    <nav className="enlaces-tabs" aria-label="Recursos">
      {recursosTabs(canCoordinate).map((tab) => (
        <Link
          key={tab}
          href={recursosHref(tab)}
          aria-current={tab === current ? "page" : undefined}
        >
          {RECURSOS_TAB_LABEL[tab]}
        </Link>
      ))}
    </nav>
  );
}

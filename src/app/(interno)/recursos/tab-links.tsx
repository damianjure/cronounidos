import { LinkTabs } from "@/components/ui/link-tabs";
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
    <LinkTabs
      label="Recursos"
      className="enlaces-tabs"
      current={current}
      tabs={recursosTabs(canCoordinate).map((tab) => ({
        key: tab,
        href: recursosHref(tab),
        label: RECURSOS_TAB_LABEL[tab],
      }))}
    />
  );
}

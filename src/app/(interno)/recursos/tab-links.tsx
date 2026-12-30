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
 * que le va a negar el acceso. Con una sola pestaña no hay nada que elegir.
 */
export function RecursosTabs({
  current,
  canCoordinate,
  canReadSongs = true,
}: {
  current: RecursosTab;
  canCoordinate: boolean;
  canReadSongs?: boolean;
}) {
  const tabs = recursosTabs(
    canCoordinate,
    canReadSongs || current === "canciones",
  );
  if (tabs.length < 2) return null;
  return (
    <LinkTabs
      label="Recursos"
      className="section-tabs"
      current={current}
      tabs={tabs.map((tab) => ({
        key: tab,
        href: recursosHref(tab),
        label: RECURSOS_TAB_LABEL[tab],
      }))}
    />
  );
}

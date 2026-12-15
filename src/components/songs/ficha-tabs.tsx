"use client";
import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { appPath } from "@/lib/app-path";
import { mine } from "@/components/ui/use-back-dismiss";
import {
  FICHA_TAB_LABEL,
  fichaTab,
  type FichaTab,
} from "@/components/songs/ficha";

/**
 * Las pestañas de la ficha abierta. Todo lo de la canción llega junto y cambiar
 * de pestaña no vuelve a pedir nada: solo cambia la dirección, y la pestaña se
 * lee de ahí, así un enlace o un recargo abren la misma parte. No suma entradas
 * al historial: «atrás» cierra la hoja. Siguen siendo enlaces (se pueden abrir en
 * otra pestaña del navegador); `data-local` evita el aviso de cambios sin
 * guardar, porque el formulario no se desmonta.
 */
export function FichaTabs({
  label,
  initial,
  tabs,
}: {
  label: string;
  initial: FichaTab;
  tabs: { name: FichaTab; href: string; panel: ReactNode }[];
}) {
  const asked = useSearchParams()?.get("ficha");
  const current = asked ? fichaTab({ ficha: asked }) : initial;
  return (
    <>
      <nav className="enlaces-tabs" aria-label={label}>
        {tabs.map(({ name, href }) => (
          <a
            key={name}
            href={appPath(href)}
            data-local=""
            aria-current={current === name ? "page" : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              window.history.replaceState(mine(), "", appPath(href));
            }}
          >
            {FICHA_TAB_LABEL[name]}
          </a>
        ))}
      </nav>
      {tabs.map(({ name, panel }) => (
        <div key={name} data-ficha={name} hidden={current !== name}>
          {panel}
        </div>
      ))}
    </>
  );
}

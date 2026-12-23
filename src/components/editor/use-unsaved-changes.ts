"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { routePath } from "@/lib/app-path";
import { useConfirm } from "@/components/ui/confirm-dialog";

/**
 * Aviso al dejar una reunión con cambios sin guardar o un guardado en curso.
 * `beforeunload` cubre recargar y cerrar; los enlaces internos se cancelan y
 * preguntan con el diálogo propio (el hook devuelve el nodo a renderizar).
 */
export function useUnsavedChanges(
  unsaved: boolean,
  // Other screens reuse the same guard with their own words (Bloque B); the
  // meeting editor keeps these defaults.
  labels: { title?: string; description?: string; confirmLabel?: string } = {},
) {
  const router = useRouter();
  const [dialog, confirm] = useConfirm();
  useEffect(() => {
    if (!unsaved) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const beforeNavigate = async (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.download ||
        // Cambia de pestaña sin desmontar el formulario: no hay nada que perder.
        link.dataset?.local !== undefined ||
        (link.target && link.target !== "_self")
      )
        return;
      const target = new URL(link.href, location.href);
      if (
        target.origin === location.origin &&
        target.pathname === location.pathname &&
        target.search === location.search
      )
        return;
      // Se cancela el clic antes de esperar la respuesta: la navegación la hace
      // router.push si la persona confirma.
      event.preventDefault();
      event.stopPropagation();
      const leave = await confirm({
        title: labels.title ?? "¿Salir de la reunión?",
        description:
          labels.description ??
          "Hay cambios sin guardar o un guardado en curso.",
        confirmLabel: labels.confirmLabel ?? "Salir",
        cancelLabel: "Seguir editando",
      });
      if (!leave) return;
      if (target.origin === location.origin)
        router.push(routePath(target.pathname) + target.search + target.hash);
      else location.assign(target.href);
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", beforeNavigate, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", beforeNavigate, true);
    };
  }, [unsaved, confirm, router]);
  return dialog;
}

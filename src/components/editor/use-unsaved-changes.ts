"use client";
import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { routePath } from "@/lib/app-path";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { stampSeq } from "@/components/ui/use-back-dismiss";

// The Back guard is one extra same-URL entry. The one under it is marked too:
// landing there is what "Back was pressed" looks like, and it still works when
// Next rewrites the guard entry after a save and drops its mark.
type GuardState = Record<string, unknown> & {
  cronoGuard?: boolean;
  cronoGuardBase?: boolean;
  cronoDetail?: unknown;
  cronoDialog?: unknown;
  cronoMenu?: boolean;
};
const historyState = () => (window.history.state ?? {}) as GuardState;

/** The top history entry belongs to a sheet, dialog or menu. */
function overlayEntryOnTop() {
  const state = historyState();
  return Boolean(state.cronoDetail || state.cronoDialog || state.cronoMenu);
}

/** A sheet, dialog or menu is on screen: Back belongs to it. */
function overlayOpen() {
  return Boolean(
    overlayEntryOnTop() ||
    document.querySelector?.(
      'dialog[open], [role="alertdialog"], details[data-menu][open]',
    ),
  );
}

function pushGuard() {
  const base: GuardState = { ...historyState(), cronoGuardBase: true };
  window.history.replaceState(base, "", location.href);
  const guard: GuardState = { ...base, cronoGuard: true };
  delete guard.cronoGuardBase;
  window.history.pushState(stampSeq(guard, {}), "", location.href);
}

/** How long a navigation gets before the screen counts as not left. */
const STILL_HERE_MS = 2000;

/** Resolves when the traversal lands, or after a while if there is none. */
function travel(delta: number) {
  return new Promise<boolean>((resolve) => {
    const finish = (landed: boolean) => {
      window.removeEventListener("popstate", onPop);
      window.clearTimeout(timer);
      resolve(landed);
    };
    const onPop = () => finish(true);
    const timer = window.setTimeout(() => finish(false), 500);
    window.addEventListener("popstate", onPop);
    window.history.go(delta);
  });
}

/**
 * Aviso al dejar una reunión con cambios sin guardar o un guardado en curso.
 * `beforeunload` cubre recargar y cerrar; los enlaces internos se cancelan y
 * preguntan con el diálogo propio (el hook devuelve el nodo a renderizar).
 *
 * `back` is opt-in: pass whether there are unsaved changes and the system Back
 * asks the same question. Screens that leave it out never touch the history.
 */
export function useUnsavedChanges(
  unsaved: boolean,
  // Other screens reuse the same guard with their own words (Bloque B); the
  // meeting editor keeps these defaults.
  labels: { title?: string; description?: string; confirmLabel?: string } = {},
  { back }: { back?: boolean } = {},
) {
  const router = useRouter();
  const [dialog, confirm] = useConfirm();
  const ask = useCallback(
    () =>
      confirm({
        title: labels.title ?? "¿Salir de la reunión?",
        description:
          labels.description ??
          "Hay cambios sin guardar o un guardado en curso.",
        confirmLabel: labels.confirmLabel ?? "Salir",
        cancelLabel: "Seguir editando",
      }),
    [confirm, labels.title, labels.description, labels.confirmLabel],
  );

  const guardsBack = back !== undefined;
  const wanted = useRef(Boolean(back));
  const armed = useRef(false);
  // True while this hook moves through the history itself.
  const moving = useRef(false);
  // The person already chose to leave: the browser must not ask again.
  const leaving = useRef(false);
  const rearm = useRef(0);

  // Keeps the history in step with `wanted`: one guard entry while there is
  // something to lose, none once it is saved.
  const sync = useCallback(function sync() {
    if (moving.current || overlayOpen()) return;
    if (wanted.current && !armed.current) {
      pushGuard();
      armed.current = true;
    } else if (!wanted.current && armed.current) {
      moving.current = true;
      void travel(-1).then(() => {
        armed.current = false;
        moving.current = false;
        sync();
      });
    }
  }, []);

  // The navigation may not happen (it failed, it was cancelled, there is
  // nothing before the screen) or may still be loading: leave the history alone
  // for a while and, if the screen is still here, guard it again.
  const guardLater = useCallback(() => {
    moving.current = true;
    window.clearTimeout(rearm.current);
    rearm.current = window.setTimeout(() => {
      moving.current = false;
      leaving.current = false;
      sync();
    }, STILL_HERE_MS);
  }, [sync]);
  useEffect(() => () => window.clearTimeout(rearm.current), []);

  // After every render: saving, or closing a sheet, changes what is on top.
  useEffect(() => {
    if (!guardsBack) return;
    wanted.current = Boolean(back);
    const timer = window.setTimeout(sync);
    return () => window.clearTimeout(timer);
  });

  useEffect(() => {
    if (!guardsBack) return;
    // A guard entry left behind (navigation without this hook's knowledge) is
    // taken over, so one Back stays enough.
    if (historyState().cronoGuard && !overlayOpen()) armed.current = true;
    const onPop = () => {
      if (moving.current) return;
      const state = historyState();
      if (!armed.current || state.cronoGuard || !state.cronoGuardBase) {
        window.setTimeout(sync);
        return;
      }
      armed.current = false;
      if (!wanted.current) {
        // Saved in the meantime: this Back should leave the screen.
        window.history.back();
        return;
      }
      // Back to the guard before asking: staying needs nothing else.
      pushGuard();
      armed.current = true;
      void ask().then(async (leave) => {
        if (!leave) return;
        moving.current = true;
        leaving.current = true;
        // One step at a time: off the guard, and off the screen only once that
        // landed, so two jumps never compete.
        const offGuard = await travel(-1);
        const left = offGuard && (await travel(-1));
        armed.current = !offGuard;
        if (!left) return guardLater();
        wanted.current = false;
        moving.current = false;
        leaving.current = false;
      });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [guardsBack, ask, sync, guardLater]);
  useEffect(() => {
    if (!unsaved) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (leaving.current) return;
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
      const leave = await ask();
      if (!leave) return;
      // The guard goes first, so it is not left behind the next screen.
      // Only the history is checked: the question may still be on screen.
      if (armed.current && !overlayEntryOnTop()) {
        moving.current = true;
        await travel(-1);
        armed.current = false;
        guardLater();
      }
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
  }, [unsaved, ask, router, guardLater]);
  return dialog;
}

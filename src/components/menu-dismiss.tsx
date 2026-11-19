"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  menuHistoryReducer,
  stampSeq,
  type MenuHistoryEvent,
  type MenuHistoryState,
} from "@/components/ui/use-back-dismiss";

const OPEN_MENUS = "details[data-menu][open]";

/**
 * Menu-style <details> (marked with data-menu) behave like menus: Escape and a
 * click outside close them, and Escape returns focus to the button that opened
 * them. Plain disclosures (forms, accordions) are left alone on purpose.
 * A route change closes them too, and an open menu owns one history entry so
 * the system Back closes it without leaving the screen.
 * Mounted once in the shell.
 */
export function MenuDismiss() {
  const pathname = usePathname();
  const history = useRef<MenuHistoryState>({ pushed: false });
  const apply = useRef<(event: MenuHistoryEvent) => void>(() => {});
  useEffect(() => {
    apply.current({ type: "route-change" });
  }, [pathname]);
  useEffect(() => {
    const openMenus = () =>
      Array.from(document.querySelectorAll<HTMLDetailsElement>(OPEN_MENUS));
    const closeMenus = () => {
      for (const menu of openMenus()) menu.open = false;
    };
    apply.current = (event) => {
      const result = menuHistoryReducer(history.current, event);
      history.current = result.state;
      for (const effect of result.effects) {
        if (effect === "push")
          window.history.pushState(
            stampSeq(window.history.state, { cronoMenu: true }),
            "",
            location.href,
          );
        else if (effect === "back") window.history.back();
        else closeMenus();
      }
    };
    const onToggle = (event: Event) => {
      const menu = event.target;
      if (!(menu instanceof HTMLDetailsElement) || !menu.matches("[data-menu]"))
        return;
      if (menu.open) apply.current({ type: "menu-open" });
      else
        apply.current({ type: "menu-close", anyOpen: openMenus().length > 0 });
    };
    const onPopState = () =>
      apply.current({
        type: "popstate",
        markerOnTop: Boolean(window.history.state?.cronoMenu),
        anyOpen: openMenus().length > 0,
      });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const menus = openMenus();
      if (menus.length === 0) return;
      const focused = document.activeElement;
      for (const menu of menus) {
        const hadFocus = focused !== null && menu.contains(focused);
        menu.open = false;
        if (hadFocus) menu.querySelector<HTMLElement>("summary")?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Node ? event.target : null;
      // A dialog opened from a menu lives in a portal: tapping it must not
      // close the menu (that would pop the dialog's history entry).
      if (target instanceof Element && target.closest('[role="alertdialog"]'))
        return;
      for (const menu of openMenus())
        if (!target || !menu.contains(target)) menu.open = false;
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("toggle", onToggle, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("toggle", onToggle, true);
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);
  return null;
}

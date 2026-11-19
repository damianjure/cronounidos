"use client";
import { useEffect } from "react";
import { decideMenuPlacement } from "@/lib/menu-placement";

const OPEN_MENUS = "details[data-menu][open]";

/**
 * Menu-style <details> (marked with data-menu) behave like menus: Escape and a
 * click outside close them, and Escape returns focus to the button that opened
 * them. Plain disclosures (forms, accordions) are left alone on purpose.
 * Mounted once in the shell.
 */
export function MenuDismiss() {
  useEffect(() => {
    const openMenus = () =>
      Array.from(document.querySelectorAll<HTMLDetailsElement>(OPEN_MENUS));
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
      for (const menu of openMenus())
        if (!target || !menu.contains(target)) menu.open = false;
    };
    // The panel is absolutely positioned: when it would be cut by the viewport
    // or covered by the fixed bottom bar, flip it above the trigger.
    const onToggle = (event: Event) => {
      const menu = event.target;
      if (!(menu instanceof HTMLDetailsElement) || !menu.open) return;
      if (!menu.classList.contains("overflow-menu")) return;
      const panel = menu.querySelector<HTMLElement>(".overflow-menu-panel");
      const trigger = menu.querySelector<HTMLElement>("summary");
      if (!panel || !trigger) return;
      menu.removeAttribute("data-placement");
      const rect = trigger.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const bar = document.querySelector(".bottom-nav");
      const topbar = document.querySelector(".topbar");
      const placement = decideMenuPlacement({
        triggerTop: rect.top,
        triggerBottom: rect.bottom,
        panelHeight: panel.offsetHeight,
        viewportHeight,
        topInset: topbar ? topbar.getBoundingClientRect().bottom : 0,
        bottomInset: bar
          ? Math.max(0, viewportHeight - bar.getBoundingClientRect().top)
          : 0,
        gap: 8,
      });
      menu.setAttribute("data-placement", placement);
    };
    document.addEventListener("toggle", onToggle, true);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("toggle", onToggle, true);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);
  return null;
}

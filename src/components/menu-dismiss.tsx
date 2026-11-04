"use client";
import { useEffect } from "react";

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
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);
  return null;
}

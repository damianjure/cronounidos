"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  bottomInsetFromBars,
  decideMenuPlacement,
  horizontalShift,
} from "@/lib/menu-placement";
import {
  createMenuRetirer,
  menuHistoryReducer,
  stampSeq,
  type MenuHistoryEvent,
  type MenuHistoryState,
} from "@/components/ui/use-back-dismiss";

const OPEN_MENUS = "details[data-menu][open]";
// Fixed bar that can cover the bottom of the viewport: the shell nav.
const BOTTOM_BARS = ".bottom-nav";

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
    const entry = createMenuRetirer(
      window,
      () => history.current.pushed,
      (click) => {
        const { target } = click;
        if (target instanceof Element && target.isConnected)
          target.dispatchEvent(
            new MouseEvent("click", click as unknown as MouseEventInit),
          );
      },
    );
    apply.current = (event) => {
      const result = menuHistoryReducer(history.current, event);
      history.current = result.state;
      for (const effect of result.effects) {
        if (effect === "push") {
          window.history.pushState(
            stampSeq(window.history.state, { cronoMenu: true }),
            "",
            location.href,
          );
          entry.pushed();
        } else if (effect === "back") entry.retire();
        else closeMenus();
      }
    };
    // The panel is absolutely positioned: when it would be cut by the viewport
    // or covered by a fixed bar, flip it above the trigger; when it would run
    // past a side, move it back inside.
    const place = (menu: HTMLDetailsElement) => {
      const panel = menu.querySelector<HTMLElement>(".overflow-menu-panel");
      const trigger = menu.querySelector<HTMLElement>("summary");
      if (!panel || !trigger) return;
      menu.removeAttribute("data-placement");
      panel.style.translate = "";
      const rect = trigger.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const topbar = document.querySelector(".topbar");
      menu.setAttribute(
        "data-placement",
        decideMenuPlacement({
          triggerTop: rect.top,
          triggerBottom: rect.bottom,
          panelHeight: panel.offsetHeight,
          viewportHeight,
          topInset: topbar ? topbar.getBoundingClientRect().bottom : 0,
          bottomInset: bottomInsetFromBars(
            viewportHeight,
            Array.from(document.querySelectorAll(BOTTOM_BARS)).map((bar) => {
              const { top, height } = bar.getBoundingClientRect();
              return { top, height };
            }),
          ),
          gap: 8,
        }),
      );
      const box = panel.getBoundingClientRect();
      const dx = horizontalShift({
        left: box.left,
        right: box.right,
        viewportWidth: document.documentElement.clientWidth,
        margin: 8,
      });
      if (dx) panel.style.translate = `${dx}px`;
    };
    // One handler: position first (up/down), then the history entry.
    const onToggle = (event: Event) => {
      const menu = event.target;
      if (!(menu instanceof HTMLDetailsElement) || !menu.matches("[data-menu]"))
        return;
      if (menu.open) {
        if (menu.classList.contains("overflow-menu")) place(menu);
        apply.current({ type: "menu-open" });
      } else
        apply.current({ type: "menu-close", anyOpen: openMenus().length > 0 });
    };
    const onPopState = () => {
      entry.landed();
      apply.current({
        type: "popstate",
        markerOnTop: Boolean(window.history.state?.cronoMenu),
        anyOpen: openMenus().length > 0,
      });
    };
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
      // Now, not with the late «toggle»: the entry must be gone before the click.
      apply.current({ type: "menu-close", anyOpen: openMenus().length > 0 });
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("click", entry.click, true);
    document.addEventListener("toggle", onToggle, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("toggle", onToggle, true);
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("click", entry.click, true);
    };
  }, []);
  return null;
}

import { useLayoutEffect, type RefObject } from "react";

/** Rows making room while one is dragged (dnd-kit takes a number, not a token). */
export const REORDER = { duration: 110, easing: "ease" } as const;

/** «150ms» or «.15s» (the build shortens it) in milliseconds; 0 when missing. */
export function toMs(value: string) {
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) return 0;
  return /[\d.]ms\s*$/.test(value) ? number : number * 1000;
}
/** A duration of tokens.css as seen from an element (En vivo has its own). */
export function durationOf(element: Element, token: string) {
  return toMs(getComputedStyle(element).getPropertyValue(token));
}
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A copy to look at only: nothing in it can be found, sent, named or played. */
function mute(copy: HTMLElement | SVGElement) {
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("inert", "");
  // Nor the card of a guided tour, which goes on by itself in another place.
  copy
    .querySelectorAll(".leaving, .driver-popover, .driver-overlay")
    .forEach((other) => other.remove());
  copy
    .querySelectorAll("dialog[open]")
    .forEach((inner) => inner.removeAttribute("open"));
  for (const node of [copy, ...copy.querySelectorAll("*")])
    for (const name of ["id", "name", "autofocus", "data-typed", "src"])
      if (name !== "src" || node.matches("iframe, audio, video"))
        node.removeAttribute(name);
}

/**
 * Plays the exit of a sheet or dialog. The real one closes at once, so Back,
 * focus and saving never wait: what leaves is a mute copy, over the page, for
 * the time its CSS says in `--leave` (34-motion.css). Call it right before
 * closing. Without the popover API it just closes, as before.
 */
export function leave(surface: HTMLElement | null | undefined) {
  if (!surface?.isConnected || !surface.parentElement) return;
  if (typeof surface.showPopover !== "function" || still()) return;
  const time = durationOf(surface, "--leave");
  const box = surface.getBoundingClientRect();
  if (!time || !box.height) return;
  const copy = surface.cloneNode(true) as HTMLElement;
  mute(copy);
  copy.removeAttribute("open");
  copy.removeAttribute("role");
  copy.removeAttribute("aria-modal");
  copy.classList.add("leaving");
  copy.popover = "manual";
  Object.assign(copy.style, {
    display: getComputedStyle(surface).display,
    position: "fixed",
    inset: `${box.top}px auto auto ${box.left}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    maxWidth: "none",
    maxHeight: "none",
    margin: "0",
    transform: "none",
  });
  surface.parentElement.append(copy);
  copy.showPopover();
  // What was scrolled and what was typed are not part of a copy.
  const [from, to] = [surface, copy].map((root) => [
    root,
    ...root.querySelectorAll<HTMLElement>(".detail-sheet-body, textarea"),
  ]);
  from.forEach((node, n) => {
    if (!to[n]) return;
    if (node instanceof HTMLTextAreaElement)
      (to[n] as HTMLTextAreaElement).value = node.value;
    to[n].scrollTop = node.scrollTop;
  });
  setTimeout(() => copy.remove(), time);
}

/** Fades out the card and the veil of a guided tour, right before it ends. */
export function fadeTour() {
  if (still()) return;
  for (const node of document.querySelectorAll<HTMLElement | SVGElement>(
    ".driver-popover, .driver-overlay",
  )) {
    const time = durationOf(node, "--duration-tour-out");
    const copy = node.cloneNode(true) as typeof node;
    mute(copy);
    copy.classList.add("tour-leaving");
    node.parentElement?.append(copy);
    setTimeout(() => copy.remove(), time);
  }
}

function leaveOnClose(element: HTMLDialogElement) {
  element.close = (value?: string) => {
    if (element.open) leave(element);
    HTMLDialogElement.prototype.close.call(element, value);
  };
}
/** `leave` for a native dialog, however it is closed: by code or unmounted. */
export function useLeaving(dialog: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    leaveOnClose(element);
    return () => {
      if (element.open) leave(element);
    };
  }, [dialog]);
}

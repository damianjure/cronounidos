"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, X } from "lucide-react";
import {
  keptMark,
  stampSeq,
  currentSeq,
  stepsToBase,
  topEntryOwner,
} from "@/components/ui/use-back-dismiss";
import type { useDirtyForms } from "@/components/ui/use-dirty-forms";
import { useLeaving } from "@/lib/motion";

// State stays in memory, not history/URL: private notes never enter browser history.
// Each nested level adds a same-URL entry so browser Back (including native gestures)
// returns one level. Preserve Next's own history fields.
export function useDetailStack<T>(
  beforeBack?: () => boolean,
  onClosed?: () => void,
  /** The sheet stays open after saving (see keptMark). */
  stays = false,
) {
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  }, [onClosed]);
  const guard = useRef(beforeBack);
  const afterClose = useRef<(() => void) | undefined>(undefined);
  const travelling = useRef(false);
  useEffect(() => {
    guard.current = beforeBack;
  }, [beforeBack]);
  const owner = useId();
  const frames = useRef<T[]>([]);
  const depthRef = useRef(0);
  // Seq of the entry under the sheet: menus and dialogs pushed above it are
  // counted by seq, so closing travels past all of them.
  const baseSeq = useRef(0);
  const travelToBase = () =>
    history.go(stepsToBase(baseSeq.current, history.state, depthRef.current));
  const [depth, setDepth] = useState(0);
  const [current, setCurrent] = useState<T | null>(null);
  const [root, setRoot] = useState<T | null>(null);
  useEffect(() => {
    const pop = () => {
      // A confirm/reason dialog open over the sheet owns this entry: its own
      // listener closes it; the sheet must not move.
      if (topEntryOwner(window.history.state) === "dialog") return;
      travelling.current = false;
      const marker = window.history.state?.cronoDetail;
      const next =
        marker?.owner === owner
          ? Math.min(marker.depth, frames.current.length)
          : 0;
      if (next < depthRef.current && guard.current && !guard.current()) {
        travelling.current = true;
        history.go(depthRef.current - next);
        afterClose.current = undefined;
        return;
      }
      const previousDepth = depthRef.current;
      depthRef.current = next;
      setDepth(next);
      setCurrent(next ? frames.current[next - 1] : null);
      setRoot(next ? frames.current[0] : null);
      if (
        !next &&
        previousDepth > 0 &&
        (afterClose.current || closed.current)
      ) {
        const callback = afterClose.current ?? closed.current!;
        afterClose.current = undefined;
        window.requestAnimationFrame(callback);
      }
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [owner]);
  // After every render: a save may have just rewritten the entry. Deferred,
  // because a render can land in the middle of a Back, when the browser is
  // already on the entry below and `pop` has not run yet: marking it then
  // would leave the sheet and the history one level apart.
  useEffect(() => {
    if (!stays) return;
    const timer = setTimeout(() => {
      if (travelling.current) return;
      const kept = keptMark(history.state, {
        owner,
        depth: depthRef.current,
        baseSeq: baseSeq.current,
      });
      if (kept) history.replaceState(kept, "", location.href);
    });
    return () => clearTimeout(timer);
  });
  function push(frame: T) {
    if (travelling.current) return;
    const next = depthRef.current + 1;
    if (depthRef.current === 0) baseSeq.current = currentSeq(history.state);
    frames.current = [...frames.current.slice(0, depthRef.current), frame];
    history.pushState(
      stampSeq(history.state, { cronoDetail: { owner, depth: next } }),
      "",
      location.href,
    );
    depthRef.current = next;
    setDepth(next);
    setCurrent(frame);
    if (next === 1) setRoot(frame);
  }
  return {
    current,
    root,
    depth,
    push,
    openRoot: (frame: T) => {
      if (travelling.current) return;
      if (depthRef.current) {
        const nextTrigger =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        afterClose.current = () => {
          nextTrigger?.focus({ preventScroll: true });
          push(frame); // Starting at zero truncates obsolete Forward entries.
        };
        travelling.current = true;
        travelToBase();
      } else push(frame);
    },
    back: () => {
      if (depthRef.current && !travelling.current) {
        travelling.current = true;
        history.back();
      }
    },
    close: (after?: () => void) => {
      if (travelling.current) return;
      afterClose.current = after;
      if (depthRef.current) {
        travelling.current = true;
        travelToBase();
      }
    },
  };
}
/**
 * Android hands Back to the sheet even when a question is open over it: that
 * Back closes the question and the sheet stays.
 */
export function closeOrDismiss(
  top: Pick<History, "state" | "back">,
  close: () => void,
) {
  if (topEntryOwner(top.state) === "dialog") top.back();
  else close();
}
export function DetailSheet({
  title,
  subtitle,
  label,
  footer,
  actions,
  frameKey = title,
  side = false,
  still = false,
  onBack,
  onClose,
  listeners,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Names the dialog when the visible title is the edited record. */
  label?: string;
  footer?: ReactNode;
  /** Buttons of the record, beside the close button. */
  actions?: ReactNode;
  frameKey?: string;
  side?: boolean;
  /** It was already open (the screen was drawn again): it does not rise. */
  still?: boolean;
  onBack?: () => void;
  onClose: () => void;
  /** Watches the forms inside (see useDirtyForms). */
  listeners?: ReturnType<typeof useDirtyForms>["listeners"];
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const [placed] = useState(still);
  useLeaving(dialog);
  const heading = useId();
  const scroll = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number>());
  const focused = useRef(new Map<string, number>());
  const focusable =
    "button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled])";
  useEffect(() => {
    const element = side ? panel.current! : dialog.current!;
    const active = document.activeElement;
    if (active instanceof HTMLElement && !element.contains(active))
      trigger.current = active;
    const overflow = document.body.style.overflow;
    if (!side) {
      document.body.style.overflow = "hidden";
      dialog.current!.showModal();
    }
    return () => {
      if (!side) {
        (element as HTMLDialogElement).close();
        document.body.style.overflow = overflow;
      }
      // A column beside the list: whoever already moved on keeps their focus.
      if (side && document.activeElement !== document.body) return;
      if (trigger.current?.isConnected) trigger.current.focus();
    };
  }, [side]);
  useEffect(() => {
    const element = scroll.current!;
    const surface = side ? panel.current! : dialog.current!;
    element.scrollTop = positions.current.get(frameKey) ?? 0;
    const index = focused.current.get(frameKey);
    const target =
      index === undefined
        ? undefined
        : element.querySelectorAll<HTMLElement>(focusable)[index];
    (
      target ?? surface.querySelector<HTMLButtonElement>("header .icon-button")
    )?.focus({
      preventScroll: true,
    });
    const savedPositions = positions.current;
    return () => {
      savedPositions.set(frameKey, element.scrollTop);
    };
  }, [frameKey, side]);
  const content = (
    <>
      <header className="detail-sheet-header">
        {onBack && (
          <button
            type="button"
            className="icon-button"
            aria-label="Volver al detalle anterior"
            onClick={onBack}
          >
            <ArrowLeft size={20} />
          </button>
        )}
        <div className="detail-sheet-title">
          <h2 id={heading}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions}
        <button
          type="button"
          className="icon-button"
          aria-label="Cerrar detalles"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      <div
        className="detail-sheet-body"
        {...listeners}
        ref={scroll}
        onFocusCapture={(event) => {
          const index = Array.from(
            event.currentTarget.querySelectorAll(focusable),
          ).indexOf(event.target);
          if (index >= 0) focused.current.set(frameKey, index);
        }}
      >
        {children}
      </div>
      {footer && <footer className="detail-sheet-footer">{footer}</footer>}
    </>
  );
  return side ? (
    <aside
      ref={panel}
      className="detail-sheet detail-sheet-side"
      role="region"
      aria-labelledby={heading}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          (onBack ?? onClose)();
        }
      }}
    >
      {content}
    </aside>
  ) : (
    <dialog
      ref={dialog}
      className="detail-sheet"
      data-still={placed || undefined}
      aria-modal="true"
      aria-label={label}
      aria-labelledby={label ? undefined : heading}
      onCancel={(event) => {
        // React bubbles the «cancel» of a dialog opened inside this one.
        if (event.target !== event.currentTarget) return;
        // Not cancelable: the browser closes it anyway and «close» follows.
        if (!event.cancelable) return;
        event.preventDefault();
        closeOrDismiss(history, onBack ?? onClose);
      }}
      // Android closes a dialog on its own when Back is pressed again with no
      // tap in between. The sheet decides when it closes: show it and ask it.
      onClose={(event) => {
        const own = dialog.current;
        if (event.target !== own || own.open) return;
        own.showModal();
        closeOrDismiss(history, onBack ?? onClose);
      }}
    >
      {content}
    </dialog>
  );
}

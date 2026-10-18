"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, X } from "lucide-react";

// State stays in memory, not history/URL: private notes never enter browser history.
// Each nested level adds a same-URL entry so browser Back (including native gestures)
// returns one level. Preserve Next's own history fields.
export function useDetailStack<T>(
  beforeBack?: () => boolean,
  onClosed?: () => void,
) {
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  }, [onClosed]);
  const guard = useRef(beforeBack);
  const afterClose = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    guard.current = beforeBack;
  }, [beforeBack]);
  const owner = useId();
  const frames = useRef<T[]>([]);
  const depthRef = useRef(0);
  const [depth, setDepth] = useState(0);
  const [current, setCurrent] = useState<T | null>(null);
  useEffect(() => {
    const pop = () => {
      const marker = window.history.state?.cronoDetail;
      const next =
        marker?.owner === owner
          ? Math.min(marker.depth, frames.current.length)
          : 0;
      if (next < depthRef.current && guard.current && !guard.current()) {
        history.go(depthRef.current - next);
        afterClose.current = undefined;
        return;
      }
      const previousDepth = depthRef.current;
      depthRef.current = next;
      setDepth(next);
      setCurrent(next ? frames.current[next - 1] : null);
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
  function push(frame: T) {
    const next = depthRef.current + 1;
    frames.current = [...frames.current.slice(0, depthRef.current), frame];
    history.pushState(
      { ...history.state, cronoDetail: { owner, depth: next } },
      "",
      location.href,
    );
    depthRef.current = next;
    setDepth(next);
    setCurrent(frame);
  }
  return {
    current,
    depth,
    push,
    back: () => {
      if (depthRef.current) history.back();
    },
    close: (after?: () => void) => {
      afterClose.current = after;
      if (depthRef.current) history.go(-depthRef.current);
    },
  };
}
export function DetailSheet({
  title,
  onBack,
  onClose,
  children,
}: {
  title: string;
  onBack?: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const scroll = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number>());
  useEffect(() => {
    const element = dialog.current!;
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    return () => {
      element.close();
      document.body.style.overflow = overflow;
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);
  useEffect(() => {
    const element = scroll.current!;
    const savedPositions = positions.current;
    element.scrollTop = savedPositions.get(title) ?? 0;
    dialog.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      savedPositions.set(title, element.scrollTop);
    };
  }, [title]);
  return (
    <dialog
      ref={dialog}
      className="detail-sheet"
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        (onBack ?? onClose)();
      }}
    >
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
        <h2 id={heading}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Cerrar detalles"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      <div className="detail-sheet-body" ref={scroll}>
        {children}
      </div>
    </dialog>
  );
}

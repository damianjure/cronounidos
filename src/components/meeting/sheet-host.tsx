"use client";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { SavedNotice } from "@/components/confirmations/saved-notice";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { useDirtyForms } from "@/components/ui/use-dirty-forms";
import { createSheetEntry, type Placed } from "./sheet-entry";

export type Sheet = {
  title: string;
  subtitle?: string;
  /** Names the dialog when the title alone does not say what it does. */
  label?: string;
  body: ReactNode;
};

/** What came back from the last save. Each server render makes a new one. */
export type SheetResult = { kind: "error" | "ok" | "saved"; text?: string };

const Open = createContext<(key: string) => void>(() => {});

/** Anchors other screens link to: their row may sit inside a closed fold. */
const LINKED = /^#(puesto|equipo|actividad)-|^#(puestos|quien-esta-libre)$/;
function revealHash() {
  if (!LINKED.test(location.hash)) return;
  const target = document.getElementById(location.hash.slice(1));
  if (!target) return;
  for (
    let fold = target.closest("details");
    fold;
    fold = fold.parentElement?.closest("details") ?? null
  )
    fold.open = true;
  target.scrollIntoView();
}

/**
 * A form action that redirects makes Next mount the page again when its form
 * is still on screen: the open sheet and teams would be lost on every save.
 * The new screen is drawn while the old one is still up, and takes them over.
 */
let onScreen: { path: string; stack: string[]; placedAt?: Placed } | undefined;
let openFolds: string[] = [];
const teamFolds = () =>
  document.querySelectorAll<HTMLDetailsElement>("details.team-fold[id]");

/**
 * One sheet for the whole Personas screen. Every list opens the same person or
 * post through it, and a sheet opened from another keeps «Volver». A sheet
 * whose key is gone after a save (the post changed hands) closes by itself.
 */
export function SheetHost({
  sheets,
  initial,
  result,
  children,
}: {
  sheets: Record<string, Sheet>;
  /** Sheet to arrive with open (a notice, or the answer just saved). */
  initial?: string;
  /** Said inside the sheet still open: it covers the notice of the page. */
  result?: SheetResult;
  children: ReactNode;
}) {
  const [arrived, setArrived] = useState(initial);
  const [replaced] = useState(() =>
    onScreen?.path === globalThis.location?.pathname ? onScreen : undefined,
  );
  const [stack, setStack] = useState<string[]>(
    initial ? [initial] : (replaced?.stack ?? []),
  );
  if (arrived !== initial) {
    setArrived(initial);
    if (initial) setStack([initial]);
  }
  // A new object is a new save, even with the same words as the one before.
  const [seen, setSeen] = useState({ result, count: 0 });
  const [dismissed, setDismissed] = useState(false);
  if (seen.result !== result) {
    setSeen({ result, count: seen.count + 1 });
    setDismissed(false);
  }
  useEffect(() => {
    revealHash();
    window.addEventListener("hashchange", revealHash);
    return () => window.removeEventListener("hashchange", revealHash);
  }, []);
  const live = stack.filter((key) => sheets[key]);
  const entry = useRef<ReturnType<typeof createSheetEntry>>(undefined);
  useLayoutEffect(() => {
    onScreen = {
      path: location.pathname,
      stack: live,
      placedAt: entry.current?.placedAt() ?? replaced?.placedAt,
    };
  });
  useLayoutEffect(() => {
    if (replaced)
      for (const fold of teamFolds())
        if (openFolds.includes(fold.id)) fold.open = true;
    return () => {
      onScreen = undefined;
      openFolds = [...teamFolds()].filter((f) => f.open).map((f) => f.id);
    };
  }, [replaced]);
  const current = live.at(-1);
  const [dialog, confirm] = useConfirm();
  const forms = useDirtyForms();
  const leave = async (next: string[]) => {
    if (
      forms.unsaved() &&
      !(await confirm({
        title: "¿Cerrar sin guardar?",
        description: "Lo que cambiaste se pierde.",
        confirmLabel: "Cerrar sin guardar",
        cancelLabel: "Seguir editando",
      }))
    )
      return;
    forms.clear();
    go(next);
  };
  const go = (next: string[]) => {
    setDismissed(true);
    setStack(next);
  };
  // What the system Back finds on screen (see createSheetEntry).
  const screen = useRef({ live, leave, go, unsaved: forms.unsaved });
  useEffect(() => {
    screen.current = { live, leave, go, unsaved: forms.unsaved };
  });
  useEffect(() => {
    const made = createSheetEntry(
      window,
      {
        isOpen: () => screen.current.live.length > 0,
        canClose: () =>
          screen.current.live.length === 1 && !screen.current.unsaved(),
        close: () => screen.current.go([]),
        stepBack: () =>
          void screen.current.leave(screen.current.live.slice(0, -1)),
      },
      replaced?.placedAt,
    );
    entry.current = made;
    window.addEventListener("popstate", made.popped);
    return () => window.removeEventListener("popstate", made.popped);
  }, [replaced]);
  // Deferred: a render can land in the middle of a Back, before `popped` ran.
  useEffect(() => {
    const timer = setTimeout(() => {
      entry.current?.sync();
      if (onScreen) onScreen.placedAt = entry.current?.placedAt();
    });
    return () => clearTimeout(timer);
  });
  return (
    <Open.Provider value={(key) => go([...live, key])}>
      {children}
      {current && (
        <DetailSheet
          frameKey={current}
          title={sheets[current].title}
          subtitle={sheets[current].subtitle}
          label={sheets[current].label}
          onBack={
            live.length > 1 ? () => void leave(live.slice(0, -1)) : undefined
          }
          onClose={() => void leave([])}
          listeners={forms.listeners}
        >
          {result && !dismissed && (
            <ResultNotice key={seen.count} result={result} />
          )}
          {sheets[current].body}
        </DetailSheet>
      )}
      {dialog}
    </Open.Provider>
  );
}

function ResultNotice({ result }: { result: SheetResult }) {
  if (result.kind === "saved") return <SavedNotice />;
  return result.kind === "error" ? (
    <p role="alert" className="error">
      {result.text}
    </p>
  ) : (
    <p role="status" className="notice">
      {result.text}
    </p>
  );
}

export function SheetButton({
  to,
  className,
  label,
  children,
}: {
  to: string;
  className?: string;
  /** Accessible name when the visible text is not enough on its own. */
  label?: string;
  children: ReactNode;
}) {
  const open = useContext(Open);
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      aria-haspopup="dialog"
      onClick={() => open(to)}
    >
      {children}
    </button>
  );
}

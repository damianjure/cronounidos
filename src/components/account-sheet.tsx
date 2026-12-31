"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { closeOrDismiss } from "@/components/ui/detail-sheet";
import { useDirtyForms } from "@/components/ui/use-dirty-forms";
import { leave, useLeaving } from "@/lib/motion";

type SheetScreen = {
  unsaved: () => boolean;
  ask: () => Promise<boolean>;
  /** Drops what was typed: the sheet shows the saved data again. */
  discard: () => void;
  isOpen: () => boolean;
  close: () => void;
  reopen: () => void;
  history: () => Pick<History, "state" | "back">;
};

/**
 * Closing a native modal sheet with something typed asks first, from its X and
 * from the system Back (the browser turns it into «cancel», or closes the
 * dialog on its own). Without anything typed the browser is left alone.
 */
export function createSheetGuard(
  screen: SheetScreen,
  asking: { current: boolean },
) {
  const leave = async () => {
    if (!screen.unsaved()) return screen.close();
    if (asking.current) return;
    asking.current = true;
    const lose = await screen.ask();
    asking.current = false;
    if (!lose) return;
    screen.discard();
    screen.close();
  };
  const back = () => closeOrDismiss(screen.history(), () => void leave());
  return {
    leave,
    cancel: (event: { cancelable: boolean; preventDefault: () => void }) => {
      // Not cancelable: the browser closes it anyway and «close» follows.
      if (!screen.unsaved() || !event.cancelable) return;
      event.preventDefault();
      back();
    },
    closed: () => {
      if (screen.isOpen() || !screen.unsaved()) return;
      screen.reopen();
      back();
    },
  };
}

/** Opens the `AccountSheet` dialog with that id (a native modal dialog). */
export function OpenSheetButton({
  target,
  className,
  children,
}: {
  target: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      onClick={() =>
        (
          document.getElementById(target) as HTMLDialogElement | null
        )?.showModal()
      }
    >
      {children}
    </button>
  );
}

/**
 * A native modal `<dialog>` rendered with the page, opened by an
 * `OpenSheetButton` whose `target` is `sheet-${id}` (or by its own trigger).
 */
export function SheetDialog({
  id,
  title,
  dialogRef,
  className,
  guard,
  listeners,
  bodyKey,
  children,
}: {
  id: string;
  title: string;
  dialogRef?: React.RefObject<HTMLDialogElement | null>;
  className?: string;
  /** Asks before closing (see createSheetGuard). */
  guard?: ReturnType<typeof createSheetGuard>;
  listeners?: ReturnType<typeof useDirtyForms>["listeners"];
  /** A new value draws the content again, dropping what was typed. */
  bodyKey?: number;
  children: ReactNode;
}) {
  const own = useRef<HTMLDialogElement>(null);
  const dialog = dialogRef ?? own;
  useLeaving(dialog);
  const heading = useId();
  const close = () => (guard ? void guard.leave() : dialog.current?.close());
  return (
    <dialog
      ref={dialog}
      id={`sheet-${id}`}
      className={`detail-sheet ${className ?? ""}`.trim()}
      aria-labelledby={heading}
      // React bubbles these from a dialog opened inside this one.
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        guard?.cancel(event);
        // Nobody stopped it: the browser closes it by itself.
        if (!event.defaultPrevented) leave(event.currentTarget);
      }}
      onClose={(event) => {
        if (event.target === event.currentTarget) guard?.closed();
      }}
    >
      <header className="detail-sheet-header">
        <h2 id={heading}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Cerrar"
          onClick={close}
        >
          <X size={20} />
        </button>
      </header>
      <div key={bodyKey} className="detail-sheet-body" {...listeners}>
        {children}
      </div>
    </dialog>
  );
}

/**
 * «Mi cuenta» row that opens its block in a sheet with a single «Guardar».
 * The content is rendered with the page (a closed native `<dialog>`), so the
 * forms are the same server forms as before and nothing waits on a client load.
 */
export function AccountSheet({
  id,
  title,
  summary,
  icon,
  openOnLoad,
  guarded,
  children,
}: {
  id: string;
  title: string;
  summary?: ReactNode;
  icon: ReactNode;
  /** Opens the sheet when the page loads (a deep link). */
  openOnLoad?: boolean;
  /** Closing with something typed asks first. */
  guarded?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const forms = useDirtyForms();
  const [round, setRound] = useState(0);
  const asking = useRef(false);
  const [question, confirm] = useConfirm();
  const screen: SheetScreen = {
    unsaved: forms.unsaved,
    ask: () =>
      confirm({
        title: "¿Cerrar sin guardar?",
        description: "Lo que cambiaste se pierde.",
        confirmLabel: "Cerrar sin guardar",
        discards: true,
        cancelLabel: "Seguir editando",
      }),
    discard: () => {
      forms.clear();
      setRound((n) => n + 1);
    },
    isOpen: () => Boolean(dialog.current?.open),
    close: () => dialog.current?.close(),
    reopen: () => dialog.current?.showModal(),
    history: () => window.history,
  };
  // Built when used: it reads the refs at that moment.
  const guard = {
    leave: () => createSheetGuard(screen, asking).leave(),
    cancel: (event: { cancelable: boolean; preventDefault: () => void }) =>
      createSheetGuard(screen, asking).cancel(event),
    closed: () => createSheetGuard(screen, asking).closed(),
  };
  useEffect(() => {
    if (openOnLoad && dialog.current && !dialog.current.open)
      dialog.current.showModal();
  }, [openOnLoad]);
  return (
    <li className="tap-row">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <span className="tap-row-icon">{icon}</span>
        <span className="tap-row-text">
          <strong>{title}</strong>
          {summary && <small>{summary}</small>}
        </span>
        <ChevronRight size={18} aria-hidden="true" className="tap-row-arrow" />
      </button>
      <SheetDialog
        id={id}
        title={title}
        dialogRef={dialog}
        className="account-sheet"
        guard={guarded ? guard : undefined}
        listeners={guarded ? forms.listeners : undefined}
        bodyKey={round}
      >
        {children}
      </SheetDialog>
      {question}
    </li>
  );
}

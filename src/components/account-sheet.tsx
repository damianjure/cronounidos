"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";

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
  children,
}: {
  id: string;
  title: string;
  dialogRef?: React.RefObject<HTMLDialogElement | null>;
  className?: string;
  children: ReactNode;
}) {
  const own = useRef<HTMLDialogElement>(null);
  const dialog = dialogRef ?? own;
  const heading = useId();
  return (
    <dialog
      ref={dialog}
      id={`sheet-${id}`}
      className={`detail-sheet ${className ?? ""}`.trim()}
      aria-labelledby={heading}
    >
      <header className="detail-sheet-header">
        <h2 id={heading}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Cerrar"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
      </header>
      <div className="detail-sheet-body">{children}</div>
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
  children,
}: {
  id: string;
  title: string;
  summary?: ReactNode;
  icon: ReactNode;
  /** Opens the sheet when the page loads (a deep link). */
  openOnLoad?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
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
      >
        {children}
      </SheetDialog>
    </li>
  );
}

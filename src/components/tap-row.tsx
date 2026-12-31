import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

/** A card that holds whole-row links (see `TapRow`). */
export function TapList({
  children,
  label,
}: {
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <ul className="tap-list" aria-label={label}>
      {children}
    </ul>
  );
}

/** The neutral round mark of a row that belongs to no team. */
export function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="tap-row-icon" aria-hidden="true">
      <Icon size={18} />
    </span>
  );
}

/**
 * A row that is one link (or, without `href`, one button) end to end, with an
 * arrow at the right: the whole row is the touch target, so there is no small
 * «Ver» next to it. `lead` is a date tile or an icon, `trail` is a status chip.
 */
export function TapRow({
  href,
  title,
  detail,
  lead,
  trail,
  action,
  onOpen,
}: {
  href?: string;
  title: React.ReactNode;
  detail?: React.ReactNode;
  lead?: React.ReactNode;
  trail?: React.ReactNode;
  /** What opening it does: a computer draws it as the row's button. */
  action?: string;
  /** Runs when the row is opened (a client caller only); never blocks the link. */
  onOpen?: () => void;
}) {
  const row = (
    <>
      {lead}
      <span className="tap-row-text">
        <strong>{title}</strong>
        {detail && <small>{detail}</small>}
      </span>
      {trail}
      <ChevronRight size={18} aria-hidden="true" className="tap-row-arrow" />
    </>
  );
  return (
    <li className="tap-row">
      {href === undefined ? (
        <button type="button" onClick={onOpen}>
          {row}
        </button>
      ) : (
        <Link href={href} onClick={onOpen} data-action={action}>
          {row}
        </Link>
      )}
    </li>
  );
}

import { shortDayLabel } from "@/lib/home-emphasis";
import { DateTile } from "@/components/date-tile";

/**
 * Tarjeta de pedido: the date of a meeting on the left, what it is on the
 * right, and what the person has to answer underneath. It is the same card in
 * Respuestas and in Inicio, so an invitation looks like an invitation anywhere.
 */
export function RequestCard({
  id,
  date,
  title,
  detail,
  className,
  label,
  children,
}: {
  id?: string;
  /** `YYYY-MM-DD`, shown as «Dom 22». */
  date: string;
  title: React.ReactNode;
  detail?: React.ReactNode;
  /** Scopes a screen's own layout of the card. */
  className?: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={["panel request-card", className].filter(Boolean).join(" ")}
      aria-label={label}
    >
      <header className="request-card-head">
        <DateTile date={date} />
        <div>
          <h3>{title}</h3>
          <p className="muted">
            {shortDayLabel(date)}
            {detail && <> · {detail}</>}
          </p>
        </div>
      </header>
      {children}
    </section>
  );
}

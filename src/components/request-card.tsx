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
  aside,
  label,
  children,
}: {
  id?: string;
  /** `YYYY-MM-DD`, shown as «Dom 22». */
  date: string;
  title: React.ReactNode;
  detail?: React.ReactNode;
  /** A chip at the right of the heading. */
  aside?: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="panel request-card" aria-label={label}>
      <header className="request-card-head">
        <DateTile date={date} kind="weekday" />
        <div>
          <h3>{title}</h3>
          {detail && <p className="muted">{detail}</p>}
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

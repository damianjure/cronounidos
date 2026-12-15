import { StatusPill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import type { MissingItem } from "@/lib/meeting-missing";

/** Each thing that is missing, as one row that opens where it gets fixed. */
export function MissingRows({
  items,
  label,
}: {
  items: MissingItem[];
  label: string;
}) {
  return (
    <TapList label={label}>
      {items.map((item) => (
        <TapRow
          key={item.key}
          href={item.href}
          title={item.title}
          detail={item.detail}
          trail={
            item.critical ? (
              <StatusPill tone="bad" icon="alert">
                Crítico
              </StatusPill>
            ) : null
          }
        />
      ))}
    </TapList>
  );
}

/** Above the activities (boceto G): whether the meeting is ready. */
export function MissingCard({ items }: { items: MissingItem[] }) {
  const title =
    items.length === 1 ? "Falta 1 cosa" : `Faltan ${items.length} cosas`;
  return (
    <details className="panel missing-card" open={items.length <= 5}>
      <summary>
        <strong>{title}</strong>{" "}
        <span className="muted">
          {items.length === 1 ? "No impide publicar" : "No impiden publicar"}
        </span>
      </summary>
      <MissingRows items={items} label={title} />
    </details>
  );
}

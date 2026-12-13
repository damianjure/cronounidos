import { z } from "zod";

const rows = z.array(
  z.object({
    role: z.string(),
    index: z.number(),
    person: z.string(),
    reason: z.enum(["away", "cannot", "unsure", "busy"]),
  }),
);

const why = {
  away: "no puede ese día",
  cannot: "no puede ese día",
  unsure: "todavía no sabe si puede ese día",
  busy: "está en otra reunión a esa hora",
};

/** After a copy: the posts left free and why. Draws nothing without any. */
export function LeftFreeNotice({ data }: { data: unknown }) {
  const parsed = rows.safeParse(data);
  if (!parsed.success || !parsed.data.length) return null;
  const count = parsed.data.length;
  return (
    <div className="notice" role="status">
      <p>
        <strong>
          {count === 1
            ? "Quedó 1 puesto libre."
            : `Quedaron ${count} puestos libres.`}
        </strong>
      </p>
      <ul>
        {parsed.data.map((row) => (
          <li key={`${row.role}-${row.index}`}>
            {row.role} {row.index}: {row.person} {why[row.reason]}
          </li>
        ))}
      </ul>
    </div>
  );
}

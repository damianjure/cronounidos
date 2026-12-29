/** How much of the total is done, as a thin bar; the figures go beside it. */
export function SummaryBar({ part, total }: { part: number; total: number }) {
  return (
    <span className="summary-bar" aria-hidden="true">
      <span style={{ width: `${total ? (part / total) * 100 : 0}%` }} />
    </span>
  );
}

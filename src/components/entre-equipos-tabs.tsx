import Link from "next/link";
import type { EntreEquiposTab, TabsState } from "@/lib/entre-equipos";

const LABEL: Record<EntreEquiposTab, string> = {
  notas: "Notas",
  pedidos: "Pedidos",
};

// Heading and tab bar of «Entre equipos». With a single tab there is nothing
// to choose, so only the heading is drawn.
export function EntreEquiposHeader({
  current,
  state,
}: {
  current: EntreEquiposTab;
  state: TabsState;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Entre equipos</h1>
        </div>
      </div>
      {state.tabs.length > 1 && (
        <nav
          className="admin-tabs entre-equipos-tabs"
          aria-label="Entre equipos"
        >
          {state.tabs.map((tab) => {
            const count = state.counts[tab];
            return (
              <Link
                key={tab}
                href={`/${tab}`}
                aria-current={tab === current ? "page" : undefined}
              >
                {LABEL[tab]}
                {count ? (
                  <span className="entre-equipos-count">
                    <span className="sr-only"> pendientes: </span>
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}

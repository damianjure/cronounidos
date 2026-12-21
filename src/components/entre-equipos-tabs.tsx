import { LinkTabs } from "@/components/ui/link-tabs";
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
  action,
}: {
  current: EntreEquiposTab;
  state: TabsState;
  /** The «+ Nota» / «+ Pedido» button, at the right of the heading. */
  action?: React.ReactNode;
}) {
  return (
    <>
      <div
        className={action ? "page-heading page-heading-row" : "page-heading"}
      >
        <div>
          <h1>Entre equipos</h1>
        </div>
        {action}
      </div>
      {state.tabs.length > 1 && (
        <LinkTabs
          className="admin-tabs entre-equipos-tabs"
          label="Entre equipos"
          current={current}
          tabs={state.tabs.map((tab) => {
            const count = state.counts[tab];
            return {
              key: tab,
              href: `/${tab}`,
              label: (
                <>
                  {LABEL[tab]}
                  {count ? (
                    <span className="entre-equipos-count">
                      <span className="sr-only"> pendientes: </span>
                      {count}
                    </span>
                  ) : null}
                </>
              ),
            };
          })}
        />
      )}
    </>
  );
}

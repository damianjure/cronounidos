import Link from "next/link";

export const BANDEJA_TABS = ["responder", "leer", "enviado"] as const;
export type BandejaTab = (typeof BANDEJA_TABS)[number];
const LABEL: Record<BandejaTab, string> = {
  responder: "Responder",
  leer: "Leer",
  enviado: "Enviado",
};

/** `?tab=` picks the tab; anything else opens «Responder». */
export function parseBandejaTab(value: string | undefined): BandejaTab {
  return (BANDEJA_TABS as readonly string[]).includes(value ?? "")
    ? (value as BandejaTab)
    : "responder";
}

/**
 * Heading and tabs of the Bandeja. A tab shows how many things wait for the
 * person; a failed read shows no number (never a zero) and «Enviado» has none.
 */
export function BandejaHeader({
  current,
  counts,
  action,
}: {
  current: BandejaTab;
  counts: { responder?: number | null; leer?: number | null };
  /** The «+ Nuevo» button, at the right of the heading. */
  action?: React.ReactNode;
}) {
  return (
    <>
      <div
        className={action ? "page-heading page-heading-row" : "page-heading"}
      >
        <div>
          <h1>Bandeja</h1>
        </div>
        {action}
      </div>
      <nav className="admin-tabs respuestas-tabs" aria-label="Bandeja">
        {BANDEJA_TABS.map((tab) => {
          const count = tab === "enviado" ? null : counts[tab];
          return (
            <Link
              key={tab}
              href={`/bandeja?tab=${tab}`}
              aria-current={tab === current ? "page" : undefined}
            >
              {LABEL[tab]}
              {count ? (
                <span className="respuestas-count">
                  <span className="sr-only">
                    {tab === "responder"
                      ? " esperan respuesta: "
                      : " sin leer: "}
                  </span>
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

import { DeskHeading } from "@/components/bandeja/desk-heading";
import { LinkTabs } from "@/components/ui/link-tabs";

const BANDEJA_TABS = ["responder", "leer", "enviado"] as const;
export type BandejaTab = (typeof BANDEJA_TABS)[number];
const LABEL: Record<BandejaTab, string> = {
  responder: "Responder",
  leer: "Leer",
  enviado: "Enviado",
};

/**
 * `?tab=` picks the tab; anything else opens «Responder». A repeated key
 * reaches the page as a list: that is anything else too.
 */
export function parseBandejaTab(
  value: string | string[] | undefined,
): BandejaTab {
  return typeof value === "string" &&
    (BANDEJA_TABS as readonly string[]).includes(value)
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
    <DeskHeading action={action}>
      <LinkTabs
        label="Bandeja"
        className="view-tabs respuestas-tabs"
        current={current}
        tabs={BANDEJA_TABS.map((tab) => {
          const count = tab === "enviado" ? null : counts[tab];
          return {
            key: tab,
            href: `/bandeja?tab=${tab}`,
            loading: `Cargando ${LABEL[tab]}`,
            label: (
              <>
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
              </>
            ),
          };
        })}
      />
    </DeskHeading>
  );
}

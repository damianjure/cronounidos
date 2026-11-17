import Link from "next/link";
import {
  RESPUESTAS_TABS,
  TAB_LABEL,
  type RespuestasTab,
  type TabCounts,
} from "@/lib/respuestas";

// Heading and tab bar of «Respuestas». Each tab shows how many things wait
// for an answer; a zero shows no number.
export function RespuestasHeader({
  current,
  counts,
}: {
  current: RespuestasTab | null;
  counts: TabCounts;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Respuestas</h1>
        </div>
      </div>
      <nav className="admin-tabs respuestas-tabs" aria-label="Respuestas">
        {RESPUESTAS_TABS.map((tab) => {
          const count = counts[tab];
          return (
            <Link
              key={tab}
              href={`/respuestas?tab=${tab}`}
              aria-current={tab === current ? "page" : undefined}
            >
              {TAB_LABEL[tab]}
              {count ? (
                <span className="respuestas-count">
                  <span className="sr-only"> pendientes: </span>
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

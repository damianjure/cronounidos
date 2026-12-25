import Link from "next/link";
import { ForYouRows } from "@/components/inicio/todo-rows";
import type { HomeView } from "@/lib/home-view";

/** «Pendientes»: every item of «Para vos», on its own view of Inicio. */
export function PendingView({
  canEdit,
  canAdmin,
  bandejaPending,
  forYouAll,
}: Pick<HomeView, "canEdit" | "canAdmin" | "bandejaPending" | "forYouAll">) {
  return (
    <>
      <p>
        <Link className="back-link" href="/inicio">
          ‹ Inicio
        </Link>
      </p>
      <div className="page-heading pendientes-heading">
        <h1>
          Pendientes
          {/* Staff read one number only, the Bandeja's: none here. */}
          {!((canEdit || canAdmin) && bandejaPending !== null) && (
            <span className="inicio-count">{forYouAll.length}</span>
          )}
        </h1>
      </div>
      {forYouAll.length > 0 ? (
        <ForYouRows entries={forYouAll} />
      ) : (
        <section className="panel empty">
          <h2>Estás al día</h2>
          <p className="muted">No tenés nada pendiente.</p>
        </section>
      )}
    </>
  );
}

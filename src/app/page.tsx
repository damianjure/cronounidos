import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { publicClient } from "@/lib/supabase/public";
import { SetupNotice } from "@/components/setup-notice";
import { Button } from "@/components/ui/button";
import { PublicAgenda, type PublicRow } from "@/components/public-agenda";
import { parsePublicNow } from "@/lib/public-now";
export const dynamic = "force-dynamic";
export const metadata = { title: "Agenda" };

export default async function Home() {
  const client = publicClient();
  const result = client
    ? await client.rpc("public_agenda", { p_meeting: null })
    : null;
  const rows = (result?.data ?? []) as PublicRow[];
  const now = client ? await client.rpc("public_now", { p_meeting: null }) : null;
  const nowKeys = parsePublicNow(now?.data);
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="muted">Unidos para Servir</p>
          <h1>Agenda</h1>
        </div>
      </div>
      {!client && <SetupNotice />}
      {result?.error && (
        <div className="notice" role="alert">
          No pudimos cargar la agenda. Probá de nuevo en un rato.
        </div>
      )}
      <div className="grid">
        <section className="panel">
          <div className="section-title">
            <h2>Próximas reuniones</h2>
            <CalendarDays size={22} />
          </div>
          {rows.length ? (
            <PublicAgenda rows={rows} nowKeys={nowKeys} />
          ) : (
            <div className="empty">
              <CalendarDays size={42} />
              <h3>
                {result?.error
                  ? "No pudimos cargar la agenda"
                  : "Todavía no hay reuniones publicadas"}
              </h3>
              <p className="muted">
                {result?.error
                  ? "Probá de nuevo en unos minutos."
                  : "Cuando se publique una reunión, vas a ver acá sus horarios."}
              </p>
            </div>
          )}
        </section>
        <aside className="stack">
          <section className="intro">
            <h2>¿Servís en un equipo?</h2>
            <p>Ingresá para ver tus asignaciones.</p>
            <Button asChild>
              <Link href="/ingresar">Ingresar</Link>
            </Button>
          </section>
        </aside>
      </div>
    </>
  );
}

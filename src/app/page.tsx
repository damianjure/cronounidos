import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { publicClient } from "@/lib/supabase/public";
import { SetupNotice } from "@/components/setup-notice";
import { Button } from "@/components/ui/button";
import { type PublicRow } from "@/components/public-agenda";
import { parseMeetingHeader } from "@/lib/agenda/meeting-header";
import { UpcomingMeetings } from "@/components/upcoming-meetings";
import { accessContext } from "@/lib/auth";
import { summarizeMeetings } from "@/lib/agenda/public-summary";
import { parsePublicNow } from "@/lib/public-now";
import { OWN_HOME_PARAM, OWN_HOME_VALUE } from "@/lib/own-home";
export const dynamic = "force-dynamic";
// A broken session check must not take the public agenda down with it.
async function sessionState() {
  try {
    return (await accessContext()).state;
  } catch {
    return null;
  }
}
export const metadata = { title: "Agenda" };

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const client = publicClient();
  const session = sessionState();
  // The agenda does not depend on who is looking: it goes out together with the
  // session check. Only an address asking for one's own home waits for it.
  const ownHome = (await searchParams)[OWN_HOME_PARAM] === OWN_HOME_VALUE;
  // The installed app and «Volver al inicio» ask for one's own home.
  if (ownHome && (await session) === "approved") redirect("/inicio");
  const [state, result, now] = await Promise.all([
    session,
    client ? client.rpc("public_agenda", { p_meeting: null }) : null,
    client ? client.rpc("public_now", { p_meeting: null }) : null,
  ]);
  const rows = (result?.data ?? []) as PublicRow[];
  const { next, later } = summarizeMeetings(
    rows,
    parsePublicNow(now?.data),
    new Date().getTime(),
  );
  const readHeader = async (id: string) => {
    if (!client) return null;
    const res = await client.rpc("public_meeting_header", { p_meeting: id });
    return parseMeetingHeader(res.error ? null : res.data);
  };
  const [place, header, heads] = await Promise.all([
    // The church address enables «Cómo llegar»; a failed read just hides it.
    client && next
      ? client.rpc("public_meeting_place", { p_meeting: next.id })
      : null,
    // Church, title and series of the next meeting; a failed read hides them.
    next ? readHeader(next.id) : null,
    // The title of each following meeting, when it has one; a failed read
    // leaves that row with day and time only.
    Promise.all(
      later
        .slice(0, 6)
        .map(async (m) => [m.id, await readHeader(m.id)] as const),
    ),
  ]);
  const address =
    typeof place?.data === "string" && !place.error ? place.data : null;
  const laterTitles: Record<string, string> = {};
  for (const [id, head] of heads) if (head?.title) laterTitles[id] = head.title;
  const guest = state !== "approved" && state !== "pending";
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Agenda</h1>
          <p className="muted">Reuniones abiertas a todos</p>
        </div>
      </div>
      {!client && <SetupNotice />}
      {result?.error && (
        <div className="notice" role="alert">
          No se pudo cargar la agenda. Reintentá.
        </div>
      )}
      {next ? (
        <UpcomingMeetings
          next={next}
          later={later}
          address={address}
          header={header}
          laterTitles={laterTitles}
          program={rows.filter((row) => row.meeting_id === next.id)}
        />
      ) : (
        <section className="panel empty">
          <CalendarDays size={42} />
          <h2>
            {result?.error
              ? "No pudimos cargar la agenda"
              : "Sin reuniones por ahora"}
          </h2>
          <p className="muted">
            {result?.error
              ? "Reintentá."
              : "Los líderes publican cada reunión unos días antes. Volvé a mirar pronto."}
          </p>
          {guest && (
            <Button asChild>
              <Link href="/ingresar">Ingresar</Link>
            </Button>
          )}
        </section>
      )}
      {guest && next && (
        <p className="agenda-signin">
          ¿Servís en un equipo? <Link href="/ingresar">Ingresar</Link>
        </p>
      )}
    </>
  );
}

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import {
  MeetingStatePill,
  meetingState,
} from "@/components/meeting/meeting-heading";
import {
  SummaryAttention,
  SummaryLive,
  SummaryProgramLinks,
  SummaryTiles,
} from "@/components/cierre/summary";
import { requireAccess } from "@/lib/auth";
import { shortDayLabel } from "@/lib/home-emphasis";
import { warmTabs } from "@/components/meeting/warm-tabs";
import { loadMeetingNav } from "@/lib/meeting-nav";
import {
  loadAttentionRows,
  personasHref,
  tasksHref,
} from "@/lib/meeting-summary-attention";
import { readMeetingSummary, summaryIsOver } from "@/lib/summary-meeting";
export const metadata = { title: "Resumen de la reunión" };

export default async function MeetingSummary({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  warmTabs(id, "cierre");
  const result = await readMeetingSummary(access, id);
  if (result.kind === "forbidden") notFound();
  if (result.kind !== "loaded")
    return (
      <>
        <h1>Resumen de la reunión</h1>
        <p className="notice error" role="alert">
          No se pudo cargar el resumen.{" "}
          <Link href={`/cronograma/${id}/resumen`}>Reintentar</Link>
        </p>
      </>
    );
  const s = result.data;
  // A finished meeting has one closing screen: Cierre.
  if (s.status === "finished") redirect(`/cronograma/${id}/cierre`);
  const team = s.scope === "team";
  const over = summaryIsOver(s.status);
  const [rows, navRead] = await Promise.all([
    over ? [] : loadAttentionRows(access, id, s, { leads: !team }),
    loadMeetingNav(id),
  ]);
  const time = navRead.kind === "loaded" ? navRead.data.time : "";
  return (
    <>
      <Link className="back-link" href="/cronograma">
        <ChevronLeft size={18} aria-hidden="true" />
        Reuniones
      </Link>
      <div className="page-heading">
        <div>
          <h1>{s.title}</h1>
          <p className="meeting-meta">
            <span>
              {shortDayLabel(s.date)}
              {time && ` · ${time}`}
              {team && " · tu equipo"}
            </span>
            <MeetingStatePill
              {...meetingState({
                title: s.title,
                date: s.date,
                time,
                status: s.status,
                published: s.status !== "draft",
                liveRunning:
                  navRead.kind === "loaded" && navRead.data.liveRunning,
              })}
            />
          </p>
        </div>
      </div>
      <MeetingNav id={id} moment="cierre" bare />
      <div className="stack">
        <SummaryAttention summary={s} rows={rows} />
        <SummaryTiles
          summary={s}
          personasHref={team ? undefined : personasHref(id)}
          tasksHref={
            team
              ? undefined
              : (rows.find((row) => row.href.startsWith("/mi-area"))?.href ??
                tasksHref(id))
          }
        />
        <section className="panel" aria-labelledby="program-title">
          <h2 id="program-title">Programa</h2>
          <SummaryProgramLinks id={id} canEdit={!team && !over} />
        </section>
        <section className="panel" aria-labelledby="live-title">
          <h2 id="live-title">En vivo</h2>
          <SummaryLive summary={s} href={team ? undefined : `/en-vivo/${id}`} />
        </section>
      </div>
    </>
  );
}

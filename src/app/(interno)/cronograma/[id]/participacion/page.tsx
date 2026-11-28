import { MeetingNav } from "@/components/meeting/meeting-nav";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import {
  AttendanceHelp,
  AttendanceNotice,
  TeamAttendanceForms,
} from "@/components/cierre/attendance";
import {
  readAttendanceTeams,
  readTeamAttendance,
} from "@/lib/cierre-participation";

export const metadata = { title: "Participación" };

export default async function Participation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const query = await searchParams;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const teams = await readAttendanceTeams(access);
  const read = await Promise.all(
    (teams.kind === "loaded" ? teams.data : []).map(async (team) => ({
      team,
      attendance: await readTeamAttendance(access, id, team.id),
    })),
  );
  const sections = read.flatMap(({ team, attendance }) =>
    attendance.kind === "loaded" && attendance.data.length
      ? [{ ...team, rows: attendance.data }]
      : [],
  );
  return (
    <>
      <h1>Participación</h1>
      <MeetingNav id={id} moment="cierre" />
      <AttendanceHelp />
      <AttendanceNotice ok={Boolean(query.ok)} error={query.error} legacy />
      {sections.length === 0 && (
        <p className="notice">
          No hay equipos para registrar: lo hace el Responsable del equipo o
          Admin.
        </p>
      )}
      {sections.map((section) => (
        <section
          className="panel stack"
          key={section.id}
          aria-labelledby={`t-${section.id}`}
        >
          <h2 id={`t-${section.id}`}>{section.name}</h2>
          <TeamAttendanceForms
            id={id}
            teamId={section.id}
            rows={section.rows}
            legacy
          />
        </section>
      ))}
    </>
  );
}

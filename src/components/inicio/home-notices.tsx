import Link from "next/link";
import { PracticeInvite } from "@/components/practice/practice-invite";
import { AnsweredLine } from "@/components/inicio/answered-line";
import { mailBlockedSentence } from "@/lib/mail/provider-status";
import type { HomeView } from "@/lib/home-view";

/** What Inicio says before its blocks: blocked mail and the last answer. */
export function HomeNotices({
  query,
  mailStatus,
  canEdit,
  hasMeetings,
  answered,
}: Pick<HomeView, "mailStatus" | "canEdit" | "hasMeetings" | "answered"> & {
  query: { fallo?: string; consulta?: string } | undefined;
}) {
  return (
    <>
      {mailStatus?.blockedSince && (
        <p className="notice error" role="alert">
          {mailBlockedSentence(mailStatus.blockedSince, mailStatus.timezone)}.{" "}
          <Link href="/administracion/diagnostico">Ver diagnóstico</Link>
        </p>
      )}
      {canEdit && !hasMeetings && <PracticeInvite />}
      {/* A confirmed answer is not repeated (owner, 14/12/2026): only a declined
      one, whose meeting leaves Inicio, keeps its way back. */}
      {answered?.status === "unavailable" && (
        <AnsweredLine meeting={answered} />
      )}
      {query?.fallo && (
        <p className="notice error" role="alert">
          {query.fallo === "conflicto"
            ? "Tu turno cambió mientras respondías. Mirá cómo quedó y contestá de nuevo."
            : "No se guardó tu respuesta. Quedó como estaba. Revisá la conexión y reintentá."}
        </p>
      )}
      {query?.consulta && (
        <p
          className={query.consulta === "ok" ? "notice" : "notice error"}
          role={query.consulta === "ok" ? "status" : "alert"}
        >
          {query.consulta === "ok"
            ? "Respuesta guardada."
            : query.consulta === "asignada"
              ? "Ya te asignaron en esa fecha. Hablá con quien asigna para cambiar tu respuesta."
              : query.consulta === "noconsultada"
                ? "Esa fecha ya no está en tus consultas."
                : "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá."}
        </p>
      )}
    </>
  );
}

import { AdminTabs } from "@/components/admin/admin-tabs";
import { z } from "zod";
import { requireAdminPage } from "@/lib/admin-page";
import {
  loadMailProviderStatus,
  mailBlockedSentence,
  type MailProviderStatus,
} from "@/lib/mail/provider-status";
import { loadMailProblems, mailProblemText } from "@/lib/mail/problems";
import { diagnosticEvents } from "@/lib/diagnostics";
import { ARGENTINA_ZONE } from "@/lib/schedule-list";
const zone = ARGENTINA_ZONE;
const periods = [1, 7, 30] as const;
const backlog = z.object({
  errors: z.array(
    z.object({
      event: z.enum(diagnosticEvents),
      area: z.string().nullable(),
      name: z.string().nullable(),
      digest: z.string().nullable(),
      count: z.number(),
      firstAt: z.string(),
      lastAt: z.string(),
      devices: z.array(z.string()),
    }),
  ),
  metrics: z.array(
    z.object({
      meetingId: z.string().nullable(),
      meetingTitle: z.string().nullable(),
      event: z.enum(diagnosticEvents),
      n: z.number(),
      p50: z.number(),
      p95: z.number(),
      max: z.number(),
    }),
  ),
});
const eventLabels: Record<(typeof diagnosticEvents)[number], string> = {
  client_error: "Error de pantalla",
  realtime_fallback: "Tiempo real caído",
  realtime_recovered: "Tiempo real recuperado",
  live_action_error: "Acción del vivo rechazada",
  live_advance: "Operador: botón → respuesta",
  live_update: "Pantalla muestra la actividad nueva",
  live_reconnect: "Reconexión tras perder la red",
  live_resume: "Volver a la app (bloqueo/desbloqueo)",
  clock_drift: "Desfase del cronómetro",
  offline_copy_opened: "Antigüedad de la copia sin conexión",
};
const reasonLabels: Record<string, string> = {
  another_controller: "Otra persona tenía el control",
  conflict: "Otro operador cambió la reunión",
  forbidden: "Sin permiso",
  lead_only: "Solo el Coordinador de reunión o Admin inicia y cierra",
  not_controller: "Ya no tenía el control",
  not_running: "La reunión no estaba en curso",
  no_response: "Sin respuesta del servidor",
  failed: "Falla sin detalle",
};
const deviceLabels: Record<string, string> = {
  android: "Android",
  ios: "iPhone",
  desktop: "Computadora",
  other: "Otro",
};
function duration(ms: number) {
  if (Math.abs(ms) < 1000) return `${ms} ms`;
  if (Math.abs(ms) < 60_000)
    return `${(ms / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} s`;
  return `${Math.round(ms / 60_000)} min`;
}
const moment = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: zone,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
type Figure = { state: "ok" | "warn" | "bad" | "none"; text: string };
// The figures never rely on color: each state carries its own sentence.
function figures(result: z.infer<typeof backlog>): Figure[] {
  const failures = result.errors.reduce((sum, e) => sum + e.count, 0);
  const dropped = result.errors
    .filter((e) => e.event === "realtime_fallback")
    .reduce((sum, e) => sum + e.count, 0);
  const shown = result.metrics.filter((r) => r.event === "live_update");
  const p95 = shown.length ? Math.max(...shown.map((r) => r.p95)) : null;
  return [
    {
      state: failures ? "warn" : "ok",
      text: failures
        ? `${failures} ${failures === 1 ? "falla" : "fallas"} en el período`
        : "Sin fallas registradas en el período",
    },
    {
      state: dropped ? "bad" : "ok",
      text: dropped
        ? `Tiempo real: se cayó ${dropped} ${dropped === 1 ? "vez" : "veces"}`
        : "Tiempo real: estable",
    },
    p95 === null
      ? { state: "none", text: "Pantalla nueva: sin mediciones" }
      : {
          state: p95 <= 1000 ? "ok" : "warn",
          text: `Pantalla nueva: ${duration(p95)} (p95)${p95 <= 1000 ? ", dentro del objetivo de 1 s" : ", supera el objetivo de 1 s"}`,
        },
  ];
}
// Mail has no period: it is how the queues stand now.
function mailFigures(mail: MailProviderStatus | null): Figure[] {
  if (!mail)
    return [{ state: "none", text: "Correo: no se pudo leer el estado" }];
  const parts = [
    mail.failed &&
      `${mail.failed} ${mail.failed === 1 ? "fallido" : "fallidos"}`,
    mail.review && `${mail.review} en revisión`,
  ].filter(Boolean);
  return [
    ...(mail.blockedSince
      ? [
          {
            state: "bad" as const,
            text: mailBlockedSentence(mail.blockedSince, mail.timezone),
          },
        ]
      : []),
    {
      state: parts.length ? "warn" : "ok",
      text: parts.length
        ? `Correo: ${parts.join(", ")}`
        : "Correo: sin fallidos ni en revisión",
    },
  ];
}
export const metadata = { title: "Diagnóstico" };

export default async function DiagnosticBacklog({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string }>;
}) {
  const access = await requireAdminPage();
  if (!access) return null;
  const requested = Number((await searchParams).dias);
  const days = periods.find((p) => p === requested) ?? 7;
  const [{ data, error }, mail, problems] = await Promise.all([
    access.client.rpc("diagnostic_backlog", {
      p_org: access.orgId,
      p_days: days,
    }),
    loadMailProviderStatus(access.client, access.orgId),
    loadMailProblems(access.client, access.orgId),
  ]);
  const parsed = error ? null : backlog.safeParse(data);
  const result = parsed?.success ? parsed.data : null;
  return (
    <>
      <div className="page-heading" data-narrow>
        <div>
          <h1>Diagnóstico</h1>
        </div>
      </div>
      <AdminTabs current="diagnostico" />
      <p className="muted">
        Fallas y tiempos del vivo que la app registra sola, sin datos
        personales. Solo para Admin.
      </p>
      <form
        className="editor-toolbar diag-period"
        aria-label="Período del diagnóstico"
      >
        <label className="field">
          <span>Período</span>
          <select name="dias" defaultValue={String(days)}>
            {periods.map((p) => (
              <option key={p} value={p}>
                {p === 1 ? "Último día" : `Últimos ${p} días`}
              </option>
            ))}
          </select>
        </label>
        <button className="button button-outline">Actualizar</button>
      </form>
      {!result && (
        <p className="notice error" role="alert">
          No se pudo cargar el diagnóstico.
        </p>
      )}
      <section className="diag-figures" aria-label="Cifras del período">
        <h2 className="visually-hidden">Cifras del período</h2>
        <ul>
          {[...(result ? figures(result) : []), ...mailFigures(mail)].map(
            (f) => (
              <li key={f.text} data-state={f.state}>
                {f.text}
              </li>
            ),
          )}
        </ul>
      </section>
      {!problems && !!(mail?.failed || mail?.review) && (
        <p className="notice error" role="alert">
          No se pudo cargar la lista de correos con problema.
        </p>
      )}
      {!!problems?.length && (
        <details className="panel">
          <summary>Correos con problema ({problems.length})</summary>
          <p className="muted">
            La app no los vuelve a mandar: si hace falta, avisale a la persona.
            {!!mail &&
              mail.failed + mail.review > problems.length &&
              ` Son los ${problems.length} más nuevos.`}
          </p>
          <ul className="member-list">
            {problems.map((row, i) => {
              const text = mailProblemText(row);
              return (
                <li key={i}>
                  <div>{`${text.what} · ${text.who}`}</div>
                  <div className="muted">{`${text.why} · ${moment(row.at).replace(" ", "\u00a0")}`}</div>
                </li>
              );
            })}
          </ul>
        </details>
      )}
      {result && (
        <>
          <details className="panel report-table">
            <summary>Fallas agrupadas ({result.errors.length})</summary>
            <table>
              <caption>Fallas agrupadas</caption>
              <thead>
                <tr>
                  <th scope="col">Qué pasó</th>
                  <th scope="col">Detalle</th>
                  <th scope="col">Veces</th>
                  <th scope="col">Primera</th>
                  <th scope="col">Última</th>
                  <th scope="col">Dispositivos</th>
                </tr>
              </thead>
              <tbody>
                {result.errors.map((row, i) => (
                  <tr key={i}>
                    <td>{eventLabels[row.event]}</td>
                    <td>
                      {[
                        row.area,
                        row.name && (reasonLabels[row.name] ?? row.name),
                        row.digest,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </td>
                    <td>{row.count}</td>
                    <td>{moment(row.firstAt)}</td>
                    <td>{moment(row.lastAt)}</td>
                    <td>
                      {row.devices.map((d) => deviceLabels[d] ?? d).join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!result.errors.length && (
              <p className="muted">Sin fallas registradas en el período.</p>
            )}
          </details>
          <details className="panel report-table">
            <summary>Métricas del vivo ({result.metrics.length})</summary>
            <table>
              <caption>Métricas del vivo</caption>
              <thead>
                <tr>
                  <th scope="col">Reunión</th>
                  <th scope="col">Medición</th>
                  <th scope="col">Muestras</th>
                  <th scope="col">Mediana</th>
                  <th scope="col">p95</th>
                  <th scope="col">Máximo</th>
                </tr>
              </thead>
              <tbody>
                {result.metrics.map((row, i) => (
                  <tr key={i}>
                    <td>{row.meetingTitle ?? "Sin reunión"}</td>
                    <td>{eventLabels[row.event]}</td>
                    <td>{row.n}</td>
                    <td>{duration(row.p50)}</td>
                    <td>{duration(row.p95)}</td>
                    <td>{duration(row.max)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!result.metrics.length && (
              <p className="muted">Sin mediciones en el período.</p>
            )}
            <p className="muted">
              El objetivo del piloto es p95 de 1 s o menos en «Pantalla muestra
              la actividad nueva». La legibilidad a 3 m y las tareas que
              necesitaron ayuda se anotan a mano.
            </p>
          </details>
        </>
      )}
    </>
  );
}

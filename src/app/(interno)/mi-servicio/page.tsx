import { randomUUID } from "node:crypto";
import { RereadAfterSave } from "@/components/reread-after-save";
import Link from "next/link";
import { ErrorState } from "@/components/error-state";
import { ServiceDates } from "@/components/mi-servicio/dates";
import { ServiceScreen } from "@/components/mi-servicio/service-desk";
import {
  ServiceFunctions,
  ServiceTeamSummary,
} from "@/components/mi-servicio/teams";
import {
  AvailabilityView,
  type AvailabilityQuery,
} from "@/components/respuestas/availability-view";
import { requireAccess } from "@/lib/auth";
import { shortDateLabel } from "@/lib/date-label";
import {
  loadParticipationCount,
  loadServiceDates,
  loadServiceTeams,
} from "@/lib/mi-servicio";
import { loadDisponibilidadPending } from "@/lib/respuestas";
import { argentinaDate } from "@/lib/schedule-list";

export const metadata = { title: "Mi servicio" };
// Remembered for these seconds: coming back is immediate (DESIGN.md).
export const unstable_dynamicStaleTime = 30;

const tabs = [
  { key: "fechas", href: "/mi-servicio", label: "Mis fechas" },
  {
    key: "disponibilidad",
    href: "/mi-servicio?tab=disponibilidad",
    label: "Disponibilidad",
  },
  { key: "funciones", href: "/mi-servicio?tab=funciones", label: "Funciones" },
];
const queriesHref = "/bandeja?tab=responder#disponibilidad";

export default async function MiServicio({
  searchParams,
}: {
  searchParams: Promise<Omit<AvailabilityQuery, "persona"> & { tab?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const { client, orgId, user } = access;
  const { tab, ok, error, t } = await searchParams;
  const active = tabs.find(({ key }) => key === tab) ?? tabs[0];
  const today = argentinaDate();
  const dated = active.key === "fechas";
  const readProfile = async () =>
    client
      .from("profiles")
      .select("person_id,first_name,last_name,display_name")
      .eq("user_id", user.id)
      .maybeSingle();
  const profileRead = readProfile();
  // Each tab reads only what it draws, and only the teams wait for the person.
  const [profile, dates, roles, pending, participation] = await Promise.all([
    profileRead,
    dated ? loadServiceDates(client, orgId, today) : null,
    active.key === "disponibilidad"
      ? { teams: [], failed: false }
      : profileRead.then((read) =>
          loadServiceTeams(client, read.data?.person_id ?? null),
        ),
    loadDisponibilidadPending(client),
    dated ? loadParticipationCount(client, orgId, today) : null,
  ]);
  if (profile.error) return <ErrorState title="No se pudo cargar" page />;
  const data = profile.data;
  const name =
    [data?.first_name, data?.last_name].filter(Boolean).join(" ") ||
    data?.display_name;

  return (
    <>
      <RereadAfterSave />
      <ServiceScreen stamp={randomUUID()} query={{ tab, ok, error, t }}>
        <div className="page-heading">
          <h1>Mi servicio</h1>
        </div>
        <nav className="section-tabs" aria-label="Mi servicio">
          {tabs.map(({ key, href, label }) => (
            <Link
              key={key}
              href={href}
              aria-current={key === active.key ? "page" : undefined}
            >
              {label}
              {key === "disponibilidad" && !!pending && (
                <>
                  <span className="notice-dot" aria-hidden="true" />
                  <span className="sr-only"> pendiente</span>
                </>
              )}
            </Link>
          ))}
        </nav>
        {active.key === "disponibilidad" && !!pending && (
          <section
            className="panel"
            data-attention
            aria-labelledby="service-pending-title"
          >
            <h2 id="service-pending-title">Te falta</h2>
            <p>
              <Link href={queriesHref}>
                {pending === 1
                  ? "1 consulta de disponibilidad por responder"
                  : `${pending} consultas de disponibilidad por responder`}
              </Link>
            </p>
          </section>
        )}
        {active.key === "fechas" && !dates && (
          <ErrorState title="No se pudo cargar" />
        )}
        {active.key === "fechas" && dates && (
          <>
            <section
              className="panel service-summary"
              aria-label="Tu perfil de servicio"
            >
              <div className="ink-card service-who">
                {name && <strong>{name}</strong>}
                <ServiceTeamSummary teams={roles.teams} />
              </div>
              <dl className="service-stats">
                <div>
                  <dt>Este año</dt>
                  <dd>{participation ?? "No se pudo cargar"}</dd>
                </div>
                <div>
                  <dt>Última</dt>
                  <dd>
                    {dates.past[0] ? shortDateLabel(dates.past[0].date) : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Próxima</dt>
                  <dd>
                    {dates.upcoming[0]
                      ? shortDateLabel(dates.upcoming[0].date)
                      : "—"}
                  </dd>
                </div>
              </dl>
            </section>
            <ServiceDates
              title="Próximas"
              dates={dates.upcoming}
              empty="No tenés fechas próximas"
              emptyHint="Cuando te asignen, aparecen acá."
              emptyAction={{
                href: "/mi-servicio?tab=disponibilidad",
                label: "Marcar días que puedo",
              }}
            />
            <ServiceDates
              title="Pasadas"
              dates={dates.past}
              empty="No tenés fechas pasadas confirmadas"
            />
          </>
        )}
        {active.key === "disponibilidad" && (
          <AvailabilityView
            access={access}
            query={{ ok, error, t }}
            own={profile}
            embedded
          />
        )}
        {active.key === "funciones" &&
          (roles.failed ? (
            <ErrorState title="No se pudo cargar" />
          ) : (
            <ServiceFunctions teams={roles.teams} />
          ))}
        {active.key !== "funciones" && (
          <details className="page-help">
            <summary>Cómo funciona</summary>
            <dl className="facts">
              {active.key === "fechas" ? (
                <div>
                  <dt>Este año</dt>
                  <dd>Cuentan las reuniones pasadas donde participaste.</dd>
                </div>
              ) : (
                <>
                  <div>
                    <dt>Cambiar un día</dt>
                    <dd>
                      Tocalo de nuevo: el tercer toque lo deja sin avisar.
                    </dd>
                  </div>
                  <div>
                    <dt>Día sin avisar</dt>
                    <dd>
                      No quiere decir que no puedas: solo que todavía no
                      avisaste.
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </details>
        )}
      </ServiceScreen>
    </>
  );
}

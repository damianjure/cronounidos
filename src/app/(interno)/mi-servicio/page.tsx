import Link from "next/link";
import { ErrorState } from "@/components/error-state";
import { ServiceDates } from "@/components/mi-servicio/dates";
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
  const profile = await client
    .from("profiles")
    .select("person_id,first_name,last_name,display_name")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profile.error) return <ErrorState title="No se pudo cargar" page />;
  const data = profile.data;
  const personId = data?.person_id ?? null;
  const name =
    [data?.first_name, data?.last_name].filter(Boolean).join(" ") ||
    data?.display_name;
  const today = argentinaDate();
  const [dates, roles, pending, participation] = await Promise.all([
    loadServiceDates(client, orgId, personId, today),
    loadServiceTeams(client, personId),
    loadDisponibilidadPending(client),
    loadParticipationCount(client, orgId, today),
  ]);

  return (
    <>
      <div className="page-heading">
        <h1>Mi servicio</h1>
      </div>
      <section
        className="panel service-summary"
        aria-label="Tu perfil de servicio"
      >
        {name && <strong>{name}</strong>}
        <ServiceTeamSummary teams={roles.teams} />
        {dates && (
          <>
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
            <p className="muted">
              Cuentan las reuniones pasadas donde participaste.
            </p>
          </>
        )}
      </section>
      {!!pending && (
        <section className="panel" aria-labelledby="service-pending-title">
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
      {!dates && <ErrorState title="No se pudo cargar" />}
      <nav className="admin-tabs" aria-label="Mi servicio">
        {tabs.map(({ key, href, label }) => (
          <Link
            key={key}
            href={href}
            aria-current={key === active.key ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {active.key === "fechas" && dates && (
        <>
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
        <>
          <p className="page-action">
            <Link className="button button-outline" href={queriesHref}>
              Ver consultas en la Bandeja
            </Link>
          </p>
          <AvailabilityView access={access} query={{ ok, error, t }} embedded />
        </>
      )}
      {active.key === "funciones" &&
        (roles.failed ? (
          <ErrorState title="No se pudo cargar" />
        ) : (
          <ServiceFunctions teams={roles.teams} />
        ))}
    </>
  );
}

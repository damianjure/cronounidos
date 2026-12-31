import { isProducer, menuRoles, type NavContext } from "./nav";
import { welcomeSteps } from "./welcome-tour";

/** Each guided tour of the app that this account can follow. */
export function guidedTours(
  context: NavContext | null,
): { href: string; title: string }[] {
  if (!context) return [];
  // The team that the person prepares: its tour opens on its next meeting.
  const leads = context.areas.find((area) => area.level === "responsible");
  return [
    welcomeSteps[menuRoles(context)[0]] && {
      href: "/inicio?recorrido=1",
      title: "Moverte por la app",
    },
    isProducer(context) && {
      href: "/cronograma/nueva?recorrido=1",
      title: "Crear una reunión",
    },
    context.admin && {
      href: "/personas?view=equipos&recorrido=1",
      title: "Cargar equipos",
    },
    leads && {
      href: `/mi-area?area=${leads.teamId}&recorrido=1`,
      title: "Preparar tu equipo",
    },
  ].filter((entry) => !!entry);
}

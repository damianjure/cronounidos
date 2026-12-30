import type { TourStep } from "@/lib/meeting-tour";
import type { MenuRole } from "@/lib/nav";

// On the phone the tour points at the bottom bar, and on the computer at the
// side menu, which has no «Más»: of the last step only the one on screen shows.
const both = (path: string) => [
  `.bottom-nav a[href$="${path}"]`,
  `.sidebar a[href$="${path}"]`,
];
const bandeja: TourStep = {
  title: "Respondé en la Bandeja",
  text: "Ahí llegan los pedidos para servir y los avisos.",
  target: both("/bandeja"),
};
const meetings = (title: string, text: string): TourStep => ({
  title,
  text,
  target: both("/cronograma"),
});
const more = (title: string, text: string): TourStep => ({
  title,
  text,
  target: ['.bottom-nav a[href$="/mas"]'],
});
const service: TourStep = {
  title: "Avisá qué días podés",
  text: "Ahí marcás los días que podés servir.",
  target: ['.sidebar a[href$="/mi-servicio"]'],
};
const days = more(
  "Avisá qué días podés",
  "En «Mi servicio» marcás los días que podés servir.",
);

/** The welcome of each role. Without a team there is nothing to show yet. */
export const welcomeSteps: Partial<Record<MenuRole, TourStep[]>> = {
  admin: [
    bandeja,
    meetings("Armá las reuniones", "Las creás, las completás y las publicás."),
    more(
      "Cargá personas y equipos",
      "En «Personas y equipos». Ayuda te muestra cómo se hace.",
    ),
    {
      title: "Cargá personas y equipos",
      text: "Ahí creás los equipos e invitás a cada persona.",
      target: ['.sidebar a[href$="/personas"]'],
    },
  ],
  coordinator: [
    bandeja,
    meetings("Armá las reuniones", "Las creás, las completás y las publicás."),
    more(
      "Encontrá el resto",
      "Tu equipo, tu servicio y, en Ayuda, cómo crear una reunión.",
    ),
    service,
  ],
  teamLead: [
    bandeja,
    {
      title: "Prepará tu equipo",
      text: "Cubrís los puestos y ves quién falta responder.",
      target: both("/mi-area"),
    },
    more(
      "Encontrá el resto",
      "Las reuniones, tu servicio y, en Ayuda, cómo preparar tu equipo.",
    ),
    service,
  ],
  programMember: [
    bandeja,
    meetings(
      "Prepará las reuniones",
      "Armás el programa y lo enviás a revisión.",
    ),
    days,
    service,
  ],
  member: [
    bandeja,
    meetings("Mirá las reuniones", "Las fechas y el programa de cada una."),
    days,
    service,
  ],
  pastor: [
    bandeja,
    meetings("Mirá las reuniones", "Si predicás, ahí cargás tu mensaje."),
    more(
      "Encontrá el resto",
      "Tu cuenta y, en Ayuda, este recorrido otra vez.",
    ),
  ],
};

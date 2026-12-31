import type { TourStep } from "@/lib/meeting-tour";

/** Where the person is while a team is being made; null while it opens. */
export type TeamsScreen = "list" | "sheet" | "people" | null;

const at = (n: number, total: number) => `Recorrido: ${n} de ${total}`;

/** «Cargar equipos»: what Admin does until the team opens. */
export const newTeamSteps: (TourStep & { screen: TeamsScreen })[] = [
  {
    screen: "list",
    title: "Creá el equipo",
    text: "Uno por cada equipo que sirve en las reuniones.",
    target: ['[data-tour="new-team"]'],
    byHand: true,
    progress: at(1, 6),
  },
  {
    screen: "sheet",
    title: "Ponele nombre y funciones",
    text: "Las funciones son lo que hace cada uno. Podés sumarlas después.",
    target: [".add-form"],
    filled: ".add-form input[required]",
    progress: at(2, 6),
  },
  {
    screen: "sheet",
    title: "Guardalo",
    text: "El equipo queda creado y elegís quiénes lo forman.",
    target: ['[data-tour="create-team"]'],
    byHand: true,
    progress: at(3, 6),
  },
  {
    screen: "people",
    title: "Elegí a las personas",
    text: "Marcá las que ya están cargadas y tocá este botón.",
    target: ['[data-tour="join-team"]'],
    above: true,
    byHand: true,
    progress: at(4, 6),
  },
];

/** The rest, in the open team. Without people there is nobody to name yet. */
export function openTeamSteps(hasPeople: boolean): TourStep[] {
  const steps: TourStep[] = [
    {
      title: "Sumá a quien falta",
      text: "Si no está cargada, escribís su nombre y la podés invitar.",
      target: [".add-person-trigger"],
      progress: hasPeople ? at(5, 6) : at(4, 4),
    },
  ];
  if (hasPeople)
    steps.push({
      title: "Nombrá un Responsable",
      text: "Tocá a la persona y elegí «Hacer responsable».",
      target: [".team-member-group .tap-row > *"],
      progress: at(6, 6),
    });
  return steps;
}

/**
 * «Preparar mi equipo»: all on one screen. What the meeting does not have (a
 * free post, somebody who has not answered) is skipped and not counted.
 */
export const myTeamSteps: TourStep[] = [
  {
    title: "Mirá qué reunión es",
    text: "Usá este control para elegir otra reunión para preparar.",
    target: [
      '.page-heading .area-picker select[name="meeting"]',
      ".team-change > summary",
    ],
  },
  {
    title: "Cubrí los puestos vacíos",
    text: "Elegís a la persona y le llega el pedido.",
    target: ['[data-tour="open-posts"] .position-actions button'],
  },
  {
    title: "Mirá quién falta responder",
    text: "Si alguien no va a poder, tocá «Reemplazar».",
    target: ['[data-tour="waiting-posts"] .position-actions button'],
  },
  {
    title: "Anotá las tareas",
    text: "Lo que hay que hacer antes, y quién se ocupa.",
    target: ['[data-tour="add-task"]'],
  },
  {
    title: "Dejá indicaciones",
    text: "Lo que tu equipo tiene que saber en cada actividad.",
    // One activity: with many, the whole list would leave the card no room.
    target: [".area-blocks .block-fold"],
  },
  {
    title: "Marcá «Lista»",
    text: "Avisa que tu equipo ya está preparado.",
    target: ['.area-state-choice button[value="ready"]'],
  },
];

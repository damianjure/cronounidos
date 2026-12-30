import type { Step } from "@/components/editor/use-new-meeting-back";

/** One thing the tour points at. Its words say what the person does there. */
export type TourStep = {
  title: string;
  text: string;
  /** What is lit: the first of these that is on screen. */
  target: string[];
  /** Without it, the tour counts what is on the screen. */
  progress?: string;
  /** The card goes over it, to leave what is below free. */
  above?: boolean;
  /** The real button that «Siguiente» presses to move on. */
  press?: string;
  /** The field that «Siguiente» asks for before going on. */
  filled?: string;
  /** Only the person's own tap goes on: the tour has no «Siguiente» here. */
  byHand?: boolean;
};

/** Programa, Personas and Publicar, once the meeting exists. */
const EDITOR_STEPS = 3;
const TITLE = 'input[name="title"]';
const progress = (n: number, total: number) => `Recorrido: ${n} de ${total}`;

/** The steps of «Nueva reunión», each on the question where it belongs. */
export function createSteps(
  oneQuestion: boolean,
  /** Whether there are active teams to pick. */
  hasTeams = true,
): (TourStep & { screen: Step })[] {
  const steps: (Omit<TourStep, "progress"> & { screen: Step })[] = [
    {
      screen: "source",
      title: "Elegí desde dónde arrancar",
      text: "Tocá una opción. «En blanco» empieza sin actividades.",
      // The question, not one option: the card would cover the ones below.
      target: [".new-step:not([hidden]) h2"],
      above: true,
      byHand: true,
    },
    {
      screen: "when",
      title: "Poné la fecha y la hora",
      text: "Si ese día ya hay otra reunión, te avisa.",
      target: [".new-step:not([hidden]) .date-time-row"],
      press: oneQuestion ? undefined : '[data-tour="when-next"]',
    },
  ];
  if (!oneQuestion && hasTeams)
    steps.push({
      screen: "teams",
      title: "Marcá los equipos",
      text: "Después, cada Responsable completa el suyo.",
      target: [".new-step:not([hidden]) .team-fieldset"],
    });
  if (!oneQuestion)
    steps.push({
      screen: "teams",
      title: "Ponele un título",
      text: "Es el nombre que van a ver todos.",
      target: [`.new-step:not([hidden]) .field:has(${TITLE})`],
      filled: TITLE,
    });
  steps.push({
    screen: oneQuestion ? "when" : "teams",
    title: "Creala cuando esté",
    text: "Queda como borrador: se publica después.",
    target: [".new-step:not([hidden]) .create-bar"],
    byHand: true,
  });
  const total = steps.length + EDITOR_STEPS;
  return steps.map((step, n) => ({
    ...step,
    progress: progress(n + 1, total),
  }));
}

/** The rest, in the editor: it only points, so nothing changes by looking. */
export function editorSteps(done: number): TourStep[] {
  const at = (n: number) => progress(done + n, done + EDITOR_STEPS);
  return [
    // One or the other: only what is on screen is shown.
    {
      title: "Revisá el programa",
      text: "Tocá una actividad para cambiarla, o sumá otra al final.",
      target: [".editor-timeline > li"],
      progress: at(1),
    },
    {
      title: "Armá el programa",
      text: "Sumá acá la primera actividad.",
      target: [".empty-state .editor-add"],
      progress: at(1),
    },
    {
      title: "Mirá quién falta",
      text: "En Personas ves los puestos sin cubrir de cada equipo.",
      target: ['.section-tabs a[href*="/personas"]'],
      progress: at(2),
    },
    {
      title: "Publicá cuando esté",
      text: "Antes de publicar te muestra qué falta revisar.",
      target: ['[data-tour="publish"]'],
      progress: at(3),
    },
    // Who cannot publish has this button instead.
    {
      title: "Enviala a revisión",
      text: "La publica otra persona, después de revisarla.",
      target: ['[data-tour="review"]'],
      progress: at(3),
    },
  ];
}

// The storage comes as a function: a browser that blocks it throws on reading
// `window.sessionStorage` itself, and the editor asks for it on every meeting.

// The offer shows once per device, like the one of «Modo práctica»: nothing is
// stored about the person.
export type TourName = "meeting" | "teams" | "my-team";
const SEEN = (tour: TourName) => `crono:${tour}-tour-seen`;
// The steps already done, while the new meeting opens (this tab only).
const GOING = (tour: TourName) => `crono:${tour}-tour`;

export function tourSeen(
  storage: () => Pick<Storage, "getItem">,
  tour: TourName = "meeting",
) {
  try {
    return storage().getItem(SEEN(tour)) !== null;
  } catch {
    // Blocked storage could never be dismissed: don't offer it.
    return true;
  }
}

export function markTourSeen(
  storage: () => Pick<Storage, "setItem">,
  tour: TourName = "meeting",
) {
  try {
    storage().setItem(SEEN(tour), "1");
  } catch {
    // Nothing to remember.
  }
}

export function leaveForEditor(
  storage: () => Pick<Storage, "setItem">,
  done: number,
) {
  try {
    storage().setItem(GOING("meeting"), String(done));
  } catch {
    // The tour ends with the meeting created.
  }
}

/** The steps done before the editor; null when no tour was going on. */
export function continueTour(storage: () => Pick<Storage, "getItem">) {
  try {
    const done = Number(storage().getItem(GOING("meeting")));
    return done >= 3 && done <= 5 ? done : null;
  } catch {
    return null;
  }
}

/** A tour with nothing to count goes on in the next screen. */
export function leaveTour(
  storage: () => Pick<Storage, "setItem">,
  tour: TourName,
) {
  try {
    storage().setItem(GOING(tour), "1");
  } catch {
    // The tour ends here.
  }
}

export function tourLeft(
  storage: () => Pick<Storage, "getItem">,
  tour: TourName,
) {
  try {
    return storage().getItem(GOING(tour)) !== null;
  } catch {
    return false;
  }
}

export function endTour(
  storage: () => Pick<Storage, "removeItem">,
  tour: TourName = "meeting",
) {
  try {
    storage().removeItem(GOING(tour));
  } catch {
    // Nothing was kept.
  }
}

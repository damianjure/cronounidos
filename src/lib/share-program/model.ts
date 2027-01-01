import { dateLabel, dateTimeLabel, timeLabel } from "@/lib/date-label";
import {
  meetingDayLabel,
  meetingWhen,
  upperFirst,
} from "@/lib/agenda/public-summary";
import { durationText } from "@/lib/editor/presentation";
import { minutesLabel } from "@/lib/live/model";
import type { PublicLine } from "@/lib/editor/public-agenda";
// «Compartir programa» (A42–A49, A56–A58). The published snapshot below is the
// only input: it has no notes, area indications, contacts, feedback or draft
// data, so neither document can print them by mistake.
type PublishedPerson = { name: string; role: string };
type PublishedBlock = {
  id: string;
  name: string;
  durationSeconds: number;
  visibility: "public" | "internal";
  /** How it reads outside; absent: its name. */
  publicName?: string | null;
  free: boolean;
  people: PublishedPerson[];
  guests: PublishedPerson[];
  subactivities: {
    title: string;
    offsetSeconds: number;
    durationSeconds: number;
    person: string | null;
  }[];
  songs: string[];
};
export type PublishedProgram = {
  meetingId: string;
  title: string;
  churchName: string | null;
  meetingType: string | null;
  date: string;
  timezone: string;
  scheduledStart: string;
  revision: number;
  publishedAt: string;
  blocks: PublishedBlock[];
  /** Lines of the public agenda with no activity behind. */
  publicLines?: PublicLine[];
};
// Why there is nothing to share, in the words the page shows.
export type ShareProgramState =
  | { kind: "ready"; program: PublishedProgram; hasDraft: boolean }
  | { kind: "unpublished"; title: string }
  | { kind: "cancelled"; title: string };

export const teamFields = {
  header: {
    logo: "Logo",
    churchName: "Nombre de la iglesia",
    title: "Título",
    meetingType: "Tipo de reunión",
    date: "Fecha",
    start: "Hora de inicio",
    end: "Hora de finalización prevista",
    totalDuration: "Duración total",
  },
  blocks: {
    name: "Nombre de la actividad",
    start: "Hora de inicio",
    end: "Finalización prevista",
    duration: "Duración",
    people: "Personas asignadas",
    role: "Función",
    subactivities: "Actividades en simultáneo",
    songs: "Títulos de canciones",
    numbering: "Numeración de actividades",
  },
  footer: {
    generatedAt: "Fecha y hora de generación",
    version: "Versión publicada",
    internalMark: "Marca «Uso interno»",
    publicLink: "Enlace al programa público",
  },
} as const;
export type TeamGroup = keyof typeof teamFields;
export type TeamOptions = {
  [G in TeamGroup]: Record<keyof (typeof teamFields)[G], boolean>;
} & { customTitle: string };
// The block name identifies each row, so it cannot be turned off: with every
// other field off the document is still the ordered list of blocks.
export const lockedTeamFields = { blocks: ["name"] } as const;
// A57 preset.
export function defaultTeamOptions(title = ""): TeamOptions {
  return {
    customTitle: title,
    header: {
      logo: false,
      churchName: false,
      title: true,
      meetingType: true,
      date: true,
      start: true,
      end: true,
      totalDuration: true,
    },
    blocks: {
      name: true,
      start: true,
      end: true,
      duration: true,
      people: true,
      role: true,
      subactivities: false,
      songs: false,
      numbering: false,
    },
    footer: {
      generatedAt: true,
      version: false,
      internalMark: true,
      publicLink: false,
    },
  };
}

// Render-agnostic document: the HTML preview and the PDF file draw the same.
type DocumentRow = {
  number?: string;
  time?: string;
  name: string;
  duration?: string;
  details: string[];
};
export type ProgramDocument = {
  kind: "public" | "team";
  logo: boolean;
  overline?: string;
  title: string;
  meta: string[];
  rows: DocumentRow[];
  footer: string[];
  fileName: string;
};

type Timed = PublishedBlock & { startsAt: number; endsAt: number };
// Same arithmetic as public_agenda: every block, public or internal, moves the
// clock, so a public block keeps its real planned time.
function timed(program: PublishedProgram): Timed[] {
  let cursor = Date.parse(program.scheduledStart);
  return program.blocks.map((block) => {
    const startsAt = cursor;
    cursor += block.durationSeconds * 1000;
    return { ...block, startsAt, endsAt: cursor };
  });
}
/** What the public agenda shows, in order: same rows as `public_agenda`. */
function publicRows(program: PublishedProgram) {
  const start = Date.parse(program.scheduledStart);
  const lines = (program.publicLines ?? []).map((line) => {
    const startsAt = start + line.offsetMinutes * 60_000;
    return {
      startsAt,
      endsAt: startsAt,
      durationSeconds: 0,
      free: false,
      name: line.text,
    };
  });
  // Stable sort: at the same time, a line goes before the activity.
  return [
    ...lines,
    ...timed(program)
      .filter((block) => block.visibility === "public")
      .map((block) => ({ ...block, name: block.publicName || block.name })),
  ].sort((a, b) => a.startsAt - b.startsAt);
}
/**
 * When the shared message says the meeting is: the day and the time of the
 * first thing the agenda shows. With nothing in it, just the day: the internal
 * call time does not leave the app.
 */
export function publicWhen(program: PublishedProgram) {
  const first = publicRows(program)[0];
  return first
    ? meetingWhen(new Date(first.startsAt).toISOString(), program.timezone)
    : upperFirst(meetingDayLabel(program.scheduledStart, program.timezone));
}
const blockName = (block: Pick<PublishedBlock, "free" | "name">) =>
  block.free ? "Libre" : block.name;
function fileName(kind: ProgramDocument["kind"], date: string) {
  return `programa-${kind === "team" ? "equipo" : "publico"}-${date || "reunion"}.pdf`;
}
function totalSeconds(program: PublishedProgram) {
  return program.blocks.reduce((sum, b) => sum + b.durationSeconds, 0);
}

// Public PDF: only public blocks with their title, time and duration — the
// same safe list the public link shows. Never names, internal blocks,
// subactivities, songs or the meeting's internal title.
export function publicDocument(program: PublishedProgram): ProgramDocument {
  const rows = publicRows(program).map((row) => ({
    time: row.free
      ? `${timeLabel(row.startsAt, program.timezone)}–${timeLabel(row.endsAt, program.timezone)}`
      : timeLabel(row.startsAt, program.timezone),
    name: blockName(row),
    duration: row.durationSeconds
      ? minutesLabel(row.durationSeconds)
      : undefined,
    details: [],
  }));
  return {
    kind: "public",
    logo: false,
    title: "Programa",
    meta: program.date ? [dateLabel(program.date)] : [],
    rows,
    footer: [],
    fileName: fileName("public", program.date),
  };
}

function peopleLine(
  people: PublishedPerson[],
  showPeople: boolean,
  showRole: boolean,
) {
  if (showPeople)
    return people
      .map((p) => (showRole && p.role ? `${p.name} · ${p.role}` : p.name))
      .join(", ");
  if (showRole)
    return [...new Set(people.map((p) => p.role).filter(Boolean))].join(", ");
  return "";
}

// Team PDF: every published block, internal included, with the fields the
// options allow. Notes and indications are not part of the input at all.
export function teamDocument(
  program: PublishedProgram,
  options: TeamOptions,
  extras: { generatedAt: Date; publicLink?: string },
): ProgramDocument {
  const { header, blocks: show, footer } = options;
  const zone = program.timezone;
  const list = timed(program);
  const first = list[0]?.startsAt ?? Date.parse(program.scheduledStart);
  const last = list.at(-1)?.endsAt ?? first;
  const schedule = [
    header.start && timeLabel(first, zone),
    header.end && timeLabel(last, zone),
  ].filter(Boolean);
  const meta = [
    header.meetingType && program.meetingType,
    header.date && program.date && dateLabel(program.date),
    schedule.length === 2
      ? `${schedule[0]}–${schedule[1]}`
      : header.start
        ? `Inicio ${schedule[0]}`
        : header.end
          ? `Finalización prevista ${schedule[0]}`
          : null,
    header.totalDuration &&
      `Duración total ${minutesLabel(totalSeconds(program))}`,
  ].filter((v): v is string => !!v);
  const rows: DocumentRow[] = list.map((block, index) => {
    const times = [
      show.start && timeLabel(block.startsAt, zone),
      show.end && timeLabel(block.endsAt, zone),
    ].filter(Boolean);
    const details: string[] = [];
    const people = peopleLine(block.people, show.people, show.role);
    if (people) details.push(people);
    const guests = peopleLine(block.guests, show.people, show.role);
    if (guests) details.push(`Invitado: ${guests}`);
    if (show.subactivities)
      for (const s of block.subactivities)
        details.push(
          `En simultáneo: ${s.title} (desde +${durationText(s.offsetSeconds)} · ${minutesLabel(s.durationSeconds)})${show.people && s.person ? ` · ${s.person}` : ""}`,
        );
    if (show.songs && block.songs.length)
      details.push(`Canciones: ${block.songs.join(", ")}`);
    return {
      number: show.numbering ? `${index + 1}.` : undefined,
      time: times.length ? times.join("–") : undefined,
      name: blockName(block),
      duration: show.duration ? minutesLabel(block.durationSeconds) : undefined,
      details,
    };
  });
  const footerLines = [
    footer.generatedAt &&
      `Generado el ${dateTimeLabel(extras.generatedAt, zone)}`,
    footer.version &&
      `Versión publicada n.º ${program.revision} · ${dateTimeLabel(program.publishedAt, zone)}`,
    footer.publicLink &&
      extras.publicLink &&
      `Programa público: ${extras.publicLink}`,
    footer.internalMark && "Uso interno",
  ].filter((v): v is string => !!v);
  return {
    kind: "team",
    logo: header.logo,
    overline:
      header.churchName && program.churchName ? program.churchName : undefined,
    title: header.title
      ? options.customTitle.trim() || program.title
      : "Programa del equipo",
    meta,
    rows,
    footer: footerLines,
    fileName: fileName("team", program.date),
  };
}

// «6 campos activos», as the collapsed group summary reads.
export function activeCount(options: TeamOptions, group: TeamGroup) {
  return Object.values(options[group]).filter(Boolean).length;
}

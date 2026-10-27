import { appPath } from "@/lib/app-path";
import { songLinks, type MediaLink } from "@/lib/media-links";
import { z } from "zod";
import {
  safeUrl,
  type Catalog,
  type EditorSnapshot,
  plannedTimes,
  isFreeBlock,
  FREE_TIME_NAME,
} from "@/lib/editor/model";

export type AgendaPerson = { id: string; name: string; role: string };
export type AgendaGuest = { name: string; role: string };
export function guestLabel(guest: AgendaGuest) {
  return guest.role ? `${guest.name} · ${guest.role}` : guest.name;
}
export type AgendaSection = {
  id: string;
  title: string;
  text?: string;
  href?: string;
  links?: MediaLink[];
};
export type AgendaBlock = {
  id: string;
  name: string;
  start: string;
  // Planned end, shown for free time ("14:30–14:35").
  end?: string;
  durationSeconds: number;
  // Free time: no activity, shown as «Libre».
  free?: boolean;
  people: AgendaPerson[];
  // One-time guests: name and role, not directory people.
  guests?: AgendaGuest[];
  teams: { id: string; name: string; people: AgendaPerson[] }[];
  sections: { title: string; items: AgendaSection[] }[];
  // Only set when the viewer is linked to a person (consultation view).
  relevance?: AgendaRelevance;
};
export type AgendaRelevance = "mine" | "team" | null;
export type AgendaScope = "all" | "mine" | "team";
export type AgendaViewer = { personId: string | null; teamIds: string[] };
export type Agenda = {
  meetingId: string;
  title: string;
  date: string;
  status: string;
  draft: boolean;
  hasDraft: boolean;
  canEdit: boolean;
  blocks: AgendaBlock[];
  // Null when the account has no linked person: there is nothing to prioritize.
  viewer?: AgendaViewer | null;
};
// What the viewer has to do with one activity. «Mío» wins over «Mi equipo».
// Rejected and replaced assignments are not current work of their own.
export function agendaRelevance(
  block: {
    links: {
      personId: string;
      teamId: string | null;
      status: string;
      replaced: boolean;
    }[];
    blockTeamId: string | null;
    subPeopleIds: string[];
  },
  viewer: AgendaViewer,
): AgendaRelevance {
  const current = block.links.filter(
    (l) => !l.replaced && l.status !== "unavailable",
  );
  if (
    viewer.personId &&
    (current.some((l) => l.personId === viewer.personId) ||
      block.subPeopleIds.includes(viewer.personId))
  )
    return "mine";
  const mine = new Set(viewer.teamIds);
  const teams = [block.blockTeamId, ...current.map((l) => l.teamId)];
  return teams.some((id) => id && mine.has(id)) ? "team" : null;
}
// Filter without reordering, and say how many activities were hidden so the
// list never pretends to be a continuous timeline.
export function scopeAgenda(blocks: AgendaBlock[], scope: AgendaScope) {
  const visible =
    scope === "all"
      ? blocks
      : blocks.filter(
          (b) =>
            b.relevance === "mine" || (scope === "team" && b.relevance === "team"),
        );
  return { visible, hidden: blocks.length - visible.length };
}
export function consultationRevision(meeting: {
  published_revision_id: string | null;
  draft_revision_id: string | null;
}) {
  // Never prefer an editable draft to an existing published plan.
  return meeting.published_revision_id ?? meeting.draft_revision_id;
}
export function resourceHref(id: string, url: string | null, hasFile: boolean) {
  if (hasFile) return appPath(`/recursos/${z.uuid().parse(id)}`);
  return safeUrl.safeParse(url).success ? url! : undefined;
}
export function freeTimeLabel(name: string) {
  const own = name.trim();
  return own && own !== FREE_TIME_NAME ? `Libre · ${own}` : "Libre";
}
export function editorAgenda(
  snapshot: EditorSnapshot,
  catalog: Catalog,
): AgendaBlock[] {
  const times = plannedTimes(snapshot.metadata, snapshot.blocks);
  return snapshot.blocks.map((b, index) => {
    const people = b.responsibles.flatMap((r) => {
      const person = catalog.people.find((p) => p.id === r.personId);
      return person
        ? [
            {
              id: person.id,
              name: person.name,
              role:
                catalog.roles.find((role) => role.id === r.roleId)?.name ??
                "Responsable",
            },
          ]
        : [];
    });
    const teamIds = new Set(
      [b.teamId, ...b.responsibles.map((r) => r.teamId)].filter(
        (id): id is string => !!id,
      ),
    );
    return {
      id: b.clientKey,
      name: b.name,
      start: times[index].label,
      end: times[index].endLabel,
      durationSeconds: b.durationSeconds,
      free: isFreeBlock(b),
      guests: b.guests,
      people,
      teams: [...teamIds].flatMap((id) => {
        const team = catalog.teams.find((t) => t.id === id);
        return team
          ? [
              {
                id,
                name: team.name,
                people: people.filter((p) =>
                  b.responsibles.some(
                    (r) => r.personId === p.id && r.teamId === id,
                  ),
                ),
              },
            ]
          : [];
      }),
      sections: [
        {
          title: "Notas",
          items: b.notes.trim()
            ? [
                {
                  id: "notes",
                  title: "Indicaciones de la actividad",
                  text: b.notes,
                },
              ]
            : [],
        },
        ...(
          [
            ["Canciones", b.songIds, catalog.songs],
            ["Mensaje", b.messageIds, catalog.messages],
            ["Anuncios", b.announcementIds, catalog.announcements],
          ] as const
        ).map(([title, ids, items]) => ({
          title,
          items: ids.flatMap((id) => {
            const item = items.find((i) => i.id === id);
            return item
              ? [
                  {
                    id,
                    title:
                      title === "Canciones" && b.songKeys?.[id]
                        ? `${item.name} (${b.songKeys[id]})`
                        : item.name,
                    text: item.description,
                    links:
                      title === "Canciones"
                        ? songLinks(
                            catalog.songs.find((s) => s.id === id) ?? {},
                          )
                        : [],
                  },
                ]
              : [];
          }),
        })),
        {
          title: "Recursos",
          items: b.resourceIds.flatMap((id) => {
            const item = catalog.resources.find((r) => r.id === id);
            return item
              ? [
                  {
                    id,
                    title: item.name,
                    href: resourceHref(id, item.url, !!item.storagePath),
                  },
                ]
              : [];
          }),
        },
        {
          title: "Actividades paralelas",
          items: b.subactivities.map((s) => ({
            id: s.clientKey,
            title: s.title,
            text: `Desde +${s.offsetSeconds / 60} min · ${s.durationSeconds / 60} min${s.notes ? `\n${s.notes}` : ""}`,
          })),
        },
        {
          title: "Más información",
          items: b.fieldSchema.flatMap((f) => {
            const value = b.customFields[f.key];
            return value !== null && value !== undefined && value !== ""
              ? [
                  {
                    id: f.key,
                    title: f.label,
                    text:
                      typeof value === "boolean"
                        ? value
                          ? "Sí"
                          : "No"
                        : String(value),
                    href:
                      f.type === "url" && safeUrl.safeParse(value).success
                        ? String(value)
                        : undefined,
                  },
                ]
              : [];
          }),
        },
      ].filter((s) => s.items.length),
    };
  });
}

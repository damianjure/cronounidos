import { z } from "zod";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";

// What list_team_notes / open_team_note return. The database already decides
// who may read each note; the page only shows what arrives.
const base = {
  id: z.uuid(),
  body: z.string(),
  createdAt: z.string(),
  author: z.string(),
  mine: z.boolean(),
  meetingId: z.uuid().nullable(),
  meetingTitle: z.string().nullable(),
  teams: z.array(z.string()),
};
export const noteList = z.array(
  z.object({
    ...base,
    withMentions: z.boolean(),
    replyCount: z.number(),
    // Who answered last and when; never the text of the reply.
    lastReplyAt: z.string().nullish(),
    lastReplyAuthor: z.string().nullish(),
    lastReplyMine: z.boolean().nullish(),
    unread: z.boolean(),
    archived: z.boolean(),
  }),
);
export const noteDetail = z.object({
  ...base,
  mentions: z.array(z.object({ name: z.string(), me: z.boolean() })),
  archived: z.boolean(),
  replies: z.array(
    z.object({
      id: z.uuid(),
      body: z.string(),
      createdAt: z.string(),
      author: z.string(),
      mine: z.boolean(),
    }),
  ),
});
export const noteCandidates = z.array(
  z.object({
    userId: z.uuid(),
    name: z.string(),
    // Names of the chosen teams this person belongs to.
    teams: z.array(z.string()).default([]),
  }),
);
export type TeamNote = z.infer<typeof noteList>[number];

export const noteErrorText: Record<string, string> = {
  permiso: "No tenés permiso para hacer esto.",
  destino: "Elegí al menos un equipo de destino válido.",
  equipo: "Elegí al menos un equipo.",
  mencion: "Solo podés mencionar a personas de los equipos elegidos.",
  reunion: "Esa reunión no está disponible para vincular.",
  datos: "Revisá el texto e intentá de nuevo.",
  confirmar: "Confirmá la eliminación para continuar.",
};
export function noteErrorCode(error: DbErrorLike | null | undefined) {
  if (isDbError(error, "forbidden")) return "permiso";
  if (isDbError(error, "invalidRecipient")) return "destino";
  if (isDbError(error, "invalidMention")) return "mencion";
  if (isDbError(error, "invalidMeeting")) return "reunion";
  return "datos";
}

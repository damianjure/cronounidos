import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { firstName } from "@/lib/home-admin";

/** The person's own posts in a running meeting (`my_live_posts`). */
const ownPosts = z.array(
  z
    .object({
      assignment_id: z.uuid(),
      team_name: z.string(),
      role_name: z.string(),
      /** Their own request, while nobody accepted. */
      request_id: z.uuid().nullable(),
      /** Who is told, without the person. */
      told: z.array(z.string()),
      has_lead: z.boolean(),
      /** They are the only one who can choose the replacement. */
      only_me: z.boolean(),
    })
    .transform((row) => ({
      id: row.assignment_id,
      team: row.team_name,
      role: row.role_name,
      requestId: row.request_id,
      told: row.told,
      hasLead: row.has_lead,
      onlyMe: row.only_me,
    })),
);
export type OwnLivePost = z.infer<typeof ownPosts>[number];

/** `null` when it could not be read: the caller keeps what it had. */
export async function loadOwnLivePosts(
  client: SupabaseClient,
  meetingId: string,
): Promise<OwnLivePost[] | null> {
  try {
    const { data, error } = await client.rpc("my_live_posts", {
      p_meeting: meetingId,
    });
    const rows = ownPosts.safeParse(data);
    return error || !rows.success ? null : rows.data;
  } catch {
    return null;
  }
}

const list = new Intl.ListFormat("es-AR", { type: "conjunction" });

/** What the question, its button and the answer say, by who is told. */
export function stepDownTexts(post: OwnLivePost) {
  const names = post.told.map((name) => firstName(name) ?? "una persona");
  const who = list.format(names);
  if (post.onlyMe)
    return {
      ask: `Sos Responsable de ${post.team}: el reemplazo lo elegís vos, en Bandeja. Tu puesto queda sin cubrir hasta que alguien acepte.`,
      send: "Dejar sin cubrir",
      sent: "Tu puesto quedó sin cubrir.",
      after: "Elegí el reemplazo en Bandeja.",
    };
  // The Responsable of the team has no active account: say it, never pretend.
  if (!names.length)
    return {
      ask: `Nadie de ${post.team} puede recibir el aviso en la app: decíselo vos a Coordinación. Tu puesto queda sin cubrir hasta que alguien acepte.`,
      send: "Dejar sin cubrir",
      sent: "Tu puesto quedó sin cubrir.",
      after: "El aviso no le llegó a nadie: decíselo vos a Coordinación.",
    };
  const charge = !post.hasLead
    ? `, a cargo de ${post.team}`
    : names.length > 1
      ? `, Responsables de ${post.team}`
      : `, Responsable de ${post.team}`;
  return {
    ask: `Le llega a ${who}${charge}. Tu puesto queda sin cubrir hasta que alguien acepte.`,
    send: `Avisar a ${who}`,
    sent: `Le avisamos a ${who}.`,
    after: "Tu puesto sigue sin cubrir hasta que alguien acepte.",
  };
}

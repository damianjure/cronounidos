import { z } from "zod";

/** Posts of a draft that the person's own team may fill (rpc list_my_open_posts). */
export const openPostRows = z.array(
  z.object({
    meetingId: z.uuid(),
    title: z.string(),
    date: z.string(),
    teamId: z.uuid(),
    teamName: z.string(),
    positionId: z.uuid(),
    role: z.string(),
    requestedBy: z.string().nullable(),
  }),
);
export type OpenPost = z.infer<typeof openPostRows>[number];

/** «Elegir quién»: the team's sheet of that draft, on the post. */
export const openPostHref = (post: OpenPost) =>
  `/cronograma/${post.meetingId}/personas?volver=inicio#puesto-${post.positionId}`;

/** «Lo pidió Carla Coordina»; null when nobody is known to have asked. */
export const askedByLine = (post: OpenPost) =>
  post.requestedBy ? `Lo pidió ${post.requestedBy}` : null;

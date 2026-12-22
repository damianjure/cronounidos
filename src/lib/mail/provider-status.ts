import { z } from "zod";
import { timeLabel } from "@/lib/date-label";

const status = z.object({
  blockedSince: z.string().nullable(),
  timezone: z.string(),
  failed: z.number(),
  review: z.number(),
});
export type MailProviderStatus = z.infer<typeof status>;

type Client = {
  rpc: (
    fn: "mail_provider_status",
    args: { p_org: string },
  ) => PromiseLike<{ data: unknown; error: unknown }>;
};

/** Admin only (the database refuses anyone else); null when it cannot be read. */
export async function loadMailProviderStatus(client: Client, orgId: string) {
  try {
    const { data, error } = await client.rpc("mail_provider_status", {
      p_org: orgId,
    });
    const parsed = error ? null : status.safeParse(data);
    return parsed?.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const mailBlockedSentence = (since: string, timeZone: string) =>
  `El correo está frenado desde las ${timeLabel(since, timeZone)}: revisá la clave o el crédito del proveedor`;

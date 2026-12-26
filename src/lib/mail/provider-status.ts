import { z } from "zod";
import { timeLabel, weekdayDateLabel } from "@/lib/date-label";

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

// The day is named when the block did not start today.
export function mailBlockedSentence(since: string, timeZone: string) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone });
  const started = day.format(new Date(since));
  const when =
    started === day.format(new Date())
      ? `las ${timeLabel(since, timeZone)}`
      : `el ${weekdayDateLabel(started)} a las ${timeLabel(since, timeZone)}`;
  return `El correo está frenado desde ${when}: revisá la clave o el crédito del proveedor`;
}

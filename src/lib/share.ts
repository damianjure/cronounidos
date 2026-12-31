import { z } from "zod";
// Sharing is a plain link to the meeting's public page (activities, times and
// durations only). No WhatsApp integration, no data leaves the app beyond the
// title, the day and time, and that public URL.
export function publicAgendaUrl(origin: string, basePath: string, id: string) {
  return `${origin}${basePath}/reuniones/${z.uuid().parse(id)}`;
}
export function whatsappShareUrl(input: {
  title: string;
  /** «Domingo 17 de enero, 10:00». */
  when: string;
  link: string;
}) {
  const text = `${input.title} · ${input.when}\n${input.link}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// «Pedir vínculo»: an account with no linked person asks an administrator over
// WhatsApp. Only the display name travels; no recipient, email or id.
export function linkRequestWhatsappUrl(displayName: string) {
  const name = displayName.trim();
  const mine = name ? `soy ${name}. Ya tengo` : "tengo una";
  const text = `Hola, ${mine} cuenta en Crono US, pero todavía no está unida a mi nombre en la lista de personas. ¿Me ayudan? Así puedo marcar los días que puedo servir.`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// E16 T10: the native share sheet opens from a user action and its result proves
// neither delivery nor reading; without it the link is copied. No WhatsApp
// integration (AGENTS.md).
export const SHARE_NOTE = "Compartir no confirma que llegó.";
export function invitationShareText(url: string) {
  return `¡Hola!\nTe invito a sumarte a un equipo en Crono US.\n\nEntrá con este enlace:\n${url}`;
}
/** For one person: who it is for, which team, and that nobody else can use it. */
export function personInvitationText(p: {
  name: string;
  team: string;
  url: string;
}) {
  const [first] = p.name.trim().split(/\s+/);
  // WhatsApp draws the text between asterisks in bold.
  return `¡Hola, ${first}!\nTe invito a sumarte a *${p.team}* en Crono US.\n\nEntrá con este enlace. Es solo para vos y sirve una vez:\n${p.url}`;
}
export type ShareEnv = {
  share?: (data: { title: string; text: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};
export async function shareInvitation(
  url: string,
  env: ShareEnv,
  /** A message that already carries the link. */
  text?: string,
): Promise<"shared" | "copied" | "cancelled" | "unavailable"> {
  if (env.share) {
    try {
      await env.share({
        title: "Invitación a Crono US",
        // No separate url: some apps would paste the link twice.
        text: text ?? invitationShareText(url),
      });
      return "shared";
    } catch (e) {
      // The person closed the sheet: nothing else to do.
      if (e instanceof Error && e.name === "AbortError") return "cancelled";
    }
  }
  if (env.clipboard) {
    try {
      await env.clipboard.writeText(text ?? url);
      return "copied";
    } catch {
      return "unavailable";
    }
  }
  return "unavailable";
}

import { z } from "zod";
// Sharing is a plain link to the existing public agenda (activities, times
// and durations only). No WhatsApp integration, no data leaves the app beyond
// the title, the date and that public URL.
export function publicAgendaUrl(origin: string, basePath: string, id: string) {
  return `${origin}${basePath}/reuniones/${z.uuid().parse(id)}`;
}
export function whatsappShareUrl(input: {
  title: string;
  date: string;
  link: string;
}) {
  const date = input.date.split("-").reverse().join("/");
  const text = `${input.title} · ${date}\n${input.link}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// «Pedir vínculo»: an account with no linked person asks an administrator over
// WhatsApp. Only the display name travels; no recipient, email or id.
export function linkRequestWhatsappUrl(displayName: string) {
  const name = displayName.trim();
  const who = name ? `soy ${name}` : "tengo una cuenta en Crono Us";
  const text = `Hola, ${who}. Mi cuenta de Crono Us todavía no está vinculada a mi persona del directorio. ¿Pueden vincularla para que pueda cargar mi disponibilidad?`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// E16 T10: the native share sheet opens from a user action and its result proves
// neither delivery nor reading; without it the link is copied. No WhatsApp
// integration (AGENTS.md).
export const SHARE_NOTE =
  "Compartir abre las opciones de tu teléfono y no confirma que el enlace haya llegado ni que lo hayan leído.";
export function invitationShareText(url: string) {
  return `Te invito a sumarte a un equipo en Crono Us: ${url}`;
}
export type ShareEnv = {
  share?: (data: { title: string; text: string; url: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};
export async function shareInvitation(
  url: string,
  env: ShareEnv,
): Promise<"shared" | "copied" | "cancelled" | "unavailable"> {
  if (env.share) {
    try {
      await env.share({
        title: "Invitación a Crono Us",
        text: invitationShareText(url),
        url,
      });
      return "shared";
    } catch (e) {
      // The person closed the sheet: nothing else to do.
      if (e instanceof Error && e.name === "AbortError") return "cancelled";
    }
  }
  if (env.clipboard) {
    try {
      await env.clipboard.writeText(url);
      return "copied";
    } catch {
      return "unavailable";
    }
  }
  return "unavailable";
}

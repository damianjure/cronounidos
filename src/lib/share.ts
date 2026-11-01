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
  const who = name ? `soy ${name}` : "tengo una cuenta en Crono US";
  const text = `Hola, ${who}. Mi cuenta de Crono US todavía no está vinculada a mi persona del directorio. ¿Pueden vincularla para que pueda cargar mi disponibilidad?`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

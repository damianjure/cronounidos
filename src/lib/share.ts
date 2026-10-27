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

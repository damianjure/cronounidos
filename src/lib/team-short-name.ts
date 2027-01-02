// The name a team carries inside a meeting card ring (owner, 11/12/2026): a few
// agreed exceptions, and the first seven letters of any other team, so a new
// team needs no setup. «music» draws a note instead of text.
import { knownAs } from "@/lib/team-tone";

export type TeamShortName = { text: string; icon: "music" | null };

const SEVEN = 7;
const norm = (name: string) =>
  name.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLocaleLowerCase("es-AR");

const EXCEPTIONS = new Map<string, TeamShortName>([
  ["multimedia", { text: "Multi", icon: null }],
  ["musica", { text: "A&A", icon: "music" }],
  ["transmision", { text: "Stream", icon: null }],
  // One letter over the cut: «Program» saves nothing and reads as English.
  ["programa", { text: "Programa", icon: null }],
  ["sonido stream", { text: "S. Stream", icon: null }],
]);

export function teamShortName(name: string): TeamShortName {
  const exception = EXCEPTIONS.get(norm(knownAs(name)));
  if (exception) return exception;
  const trimmed = name.trim();
  return { text: Array.from(trimmed).slice(0, SEVEN).join(""), icon: null };
}

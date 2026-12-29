// Setlist (plan UI/UX 17/12/2026): the one line each song row and the collapsed
// «Equipo del día» row say, so the screen reads who leads and who sings without
// opening anything.

type Named = { personId: string; name: string | null };

const firstName = (name: string | null) =>
  name?.trim().split(/\s+/)[0] || "Integrante";

/** «Tono G · Ana Martínez»: one voice by full name, several by first name. */
export function songRowDetail(
  key: string | null | undefined,
  voices: Named[],
  canPick: boolean,
  /** False when the row has its own key control: the line then says only the voices. */
  withKey = true,
) {
  const tone = key ? `Tono ${key}` : "Sin tono";
  const join = (rest: string) => (withKey ? `${tone} · ${rest}` : rest);
  if (voices.length === 0)
    return canPick
      ? { text: join("Voz por elegir"), voicePending: true }
      : { text: withKey ? tone : "", voicePending: false };
  const names =
    voices.length === 1
      ? [voices[0].name ?? "Voz asignada"]
      : voices.map((voice) => firstName(voice.name));
  return { text: join(names.join(", ")), voicePending: false };
}

/** On the phone the key is not a control but the start of the line: «Re · Ana». */
export function songRowShort(
  key: string | null | undefined,
  voices: Named[],
  canPick: boolean,
) {
  const names = voices
    .map((voice) => (voice.name ? firstName(voice.name) : "Voz asignada"))
    .join(", ");
  return [key || "Sin tono", names || (canPick && "Voz por elegir")]
    .filter(Boolean)
    .join(" · ");
}

/** «Lidera Ana Martínez · Luis, Eva»: the leader in full, the rest by first name. */
export function teamLine(team: Named[], leaderId: string) {
  if (team.length === 0) return "Todavía no elegiste a nadie";
  const leader = team.find((person) => person.personId === leaderId);
  const others = team
    .filter((person) => person.personId !== leader?.personId)
    .map((person) => firstName(person.name));
  const head = leader
    ? `Lidera ${leader.name ?? "Integrante"}`
    : "Sin líder marcado";
  return others.length ? `${head} · ${others.join(", ")}` : head;
}

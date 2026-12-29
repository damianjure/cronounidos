import { describe, expect, it } from "vitest";
import { songRowDetail, songRowShort, teamLine } from "@/lib/music/setlist-row";

// Setlist (plan UI/UX 17/12/2026): one row per song and the collapsed team row.
const ana = { personId: "a", name: "Ana Martínez" };
const luis = { personId: "l", name: "Luis Pérez" };
const eva = { personId: "e", name: "Eva Gómez Ruiz" };

describe("songRowDetail", () => {
  it("says the tone and the voice, full name for one voice", () => {
    expect(songRowDetail("G", [ana], true)).toEqual({
      text: "Tono G · Ana Martínez",
      voicePending: false,
    });
  });
  it("uses first names when there are several voices", () => {
    expect(songRowDetail("D", [ana, luis, eva], true).text).toBe(
      "Tono D · Ana, Luis, Eva",
    );
  });
  it("asks for a voice only when there are people to choose from", () => {
    expect(songRowDetail("E", [], true)).toEqual({
      text: "Tono E · Voz por elegir",
      voicePending: true,
    });
    expect(songRowDetail("E", [], false)).toEqual({
      text: "Tono E",
      voicePending: false,
    });
  });
  it("says «Sin tono» when no key was chosen, and survives a missing name", () => {
    expect(
      songRowDetail(null, [{ personId: "x", name: null }], true).text,
    ).toBe("Sin tono · Voz asignada");
    expect(songRowDetail("", [], false).text).toBe("Sin tono");
  });
});

describe("songRowDetail with the key as its own control", () => {
  it("leaves the tone to the control and says only who sings", () => {
    expect(songRowDetail("G", [ana], true, false)).toEqual({
      text: "Ana Martínez",
      voicePending: false,
    });
    expect(songRowDetail("G", [], true, false)).toEqual({
      text: "Voz por elegir",
      voicePending: true,
    });
    expect(songRowDetail("G", [], false, false)).toEqual({
      text: "",
      voicePending: false,
    });
  });
});

describe("songRowShort, the line of the phone", () => {
  it("says key and voice, by first name", () => {
    expect(songRowShort("D", [ana], true)).toBe("D · Ana");
    expect(songRowShort("D", [ana, luis], true)).toBe("D · Ana, Luis");
  });
  it("says what is still to choose", () => {
    expect(songRowShort(null, [], true)).toBe("Sin tono · Voz por elegir");
    expect(songRowShort("D", [], false)).toBe("D");
    expect(songRowShort("D", [{ personId: "x", name: null }], true)).toBe(
      "D · Voz asignada",
    );
  });
});

describe("teamLine", () => {
  it("names the leader first and then who sings, by first name", () => {
    expect(teamLine([ana, luis, eva], "a")).toBe(
      "Lidera Ana Martínez · Luis, Eva",
    );
  });
  it("says there is no leader when none was marked", () => {
    expect(teamLine([ana, luis], "")).toBe("Sin líder marcado · Ana, Luis");
  });
  it("shows only the leader when nobody else was chosen", () => {
    expect(teamLine([ana], "a")).toBe("Lidera Ana Martínez");
  });
  it("invites to choose when the team is empty", () => {
    expect(teamLine([], "")).toBe("Todavía no elegiste a nadie");
  });
});

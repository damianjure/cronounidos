import { describe, expect, it } from "vitest";
import { teamShortName } from "@/lib/team-short-name";

describe("teamShortName", () => {
  it("uses the agreed short names", () => {
    expect(teamShortName("Multimedia")).toEqual({ text: "Multi", icon: null });
    expect(teamShortName("Transmisión").text).toBe("Stream");
    expect(teamShortName("Sonido Stream").text).toBe("S. Stream");
  });
  it("draws a note for Música, with or without the accent", () => {
    expect(teamShortName("Música").icon).toBe("music");
    expect(teamShortName("musica").icon).toBe("music");
  });
  it("cuts any other team to its first seven letters", () => {
    expect(teamShortName("Programa").text).toBe("Program");
    expect(teamShortName("Bienvenida").text).toBe("Bienven");
    expect(teamShortName("Niños").text).toBe("Niños");
    expect(teamShortName("Sonido").text).toBe("Sonido");
    expect(teamShortName("  Seguridad ").text).toBe("Segurid");
  });
});

// PR C, grupo 6 (música y notas): `rpcErrorCode` y `noteErrorCode` leen el
// código de la base (o el texto viejo), no fragmentos del mensaje.
import { describe, expect, it } from "vitest";
import { rpcErrorCode } from "@/lib/music/errors";
import { noteErrorCode } from "@/lib/team-notes";
import type { DbErrorKey } from "@/lib/db-errors";
import { dbErrorVariants, otherDbError } from "./helpers/db-error-variants";

const music: [DbErrorKey, string][] = [
  ["repertoireVersionConflict", "conflicto"],
  ["materialVersionConflict", "conflicto"],
  ["liveStarted", "vivo"],
  ["alreadyAnswered", "respondido"],
  ["forbidden", "permiso"],
  ["meetingClosed", "cerrada"],
  ["invalidPlaylist", "playlist"],
  ["invalidChords", "cifrado"],
  ["invalidKey", "tono"],
  ["invalidLeadVoices", "voces"],
  ["invalidWorshipTeam", "equipo"],
  ["invalidLeader", "lider"],
  ["invalidNote", "nota"],
  ["invalidLink", "enlace"],
  ["emptyRepertoire", "vacio"],
  ["noMaterial", "sin-material"],
  ["repertoireChangedSince", "cambio-posterior"],
  ["chordsChangedSince", "cambio-posterior"],
  ["lyricsChangedSince", "cambio-posterior"],
  ["nothingToUndo", "nada"],
];
describe("rpcErrorCode", () => {
  for (const [key, code] of music)
    for (const { label, error } of dbErrorVariants(key))
      it(`${key} por ${label} → ${code}`, () =>
        expect(rpcErrorCode(error)).toBe(code));
  it("un error ajeno → datos", () =>
    expect(rpcErrorCode(otherDbError)).toBe("datos"));
  it("sin error → datos", () => expect(rpcErrorCode(undefined)).toBe("datos"));
});

const notes: [DbErrorKey, string][] = [
  ["forbidden", "permiso"],
  ["invalidRecipient", "destino"],
  ["invalidMention", "mencion"],
  ["invalidMeeting", "reunion"],
];
describe("noteErrorCode", () => {
  for (const [key, code] of notes)
    for (const { label, error } of dbErrorVariants(key))
      it(`${key} por ${label} → ${code}`, () =>
        expect(noteErrorCode(error)).toBe(code));
  it("un error ajeno → datos", () =>
    expect(noteErrorCode(otherDbError)).toBe("datos"));
});

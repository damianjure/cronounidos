import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { agendaParts } from "@/lib/agenda/model";

describe("agendaParts", () => {
  it("gives each part its start time and song names, skipping unknown songs", () => {
    const parts = agendaParts(
      "11:00",
      [
        {
          key: "a",
          title: "Coro",
          durationSeconds: 300,
          person: "Julia Demo",
          songIds: ["s1", "borrada"],
        },
        {
          key: "b",
          title: "Cierre",
          durationSeconds: 300,
          person: null,
          songIds: [],
        },
      ],
      (id) => (id === "s1" ? "Casa de la mañana" : undefined),
    );
    expect(parts.map((p) => [p.start, p.title, p.songs])).toEqual([
      ["11:00", "Coro", ["Casa de la mañana"]],
      ["11:05", "Cierre", []],
    ]);
  });
});

describe("vista de lectura › partes", () => {
  it("the row lists the parts and the server reads them through the RPC", () => {
    const view = readFileSync("src/components/agenda/agenda-view.tsx", "utf8");
    const server = readFileSync("src/lib/agenda/server.ts", "utf8");
    expect(view).toContain('className="agenda-parts"');
    expect(server).toContain('rpc("get_program_parts"');
    expect(server).not.toContain('from("block_parts")');
  });
});

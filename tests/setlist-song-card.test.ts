import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import { SongVoices } from "@/components/music/song-voices";
import { saveSongToneVoices } from "@/app/(interno)/repertorio/[id]/actions";
import { readAppCss } from "./helpers/app-css";

// Tarjeta de canción del Setlist (decidido 09/12/2026): título con ⋮, grupos
// Tono / Voces / Cifrado con un mismo rótulo, campos de 44 px y un solo
// «Guardar» para tono y voces. Datos ficticios.
const meeting = "80000000-0000-4000-8000-000000000001";
const song = "80000000-0000-4000-8000-000000000002";
const other = "80000000-0000-4000-8000-000000000003";
const block = "80000000-0000-4000-8000-000000000004";
const p1 = "80000000-0000-4000-8000-000000000011";
const p2 = "80000000-0000-4000-8000-000000000012";
const people = [
  { personId: p1, name: "Ana Martínez" },
  { personId: p2, name: "Luis Pérez" },
];
const render = (editable = true, options = people, currentKey = "D") =>
  renderToStaticMarkup(
    h(SongVoices, {
      meetingId: meeting,
      songId: song,
      leads: [{ personId: p1, name: "Ana Martínez" }],
      options,
      editable,
      version: 3,
      currentKey,
    }),
  ).replaceAll("<!-- -->", "");

describe("la pantalla", () => {
  const page = readFileSync(
    "src/app/(interno)/repertorio/[id]/page.tsx",
    "utf8",
  );
  const card = page.slice(
    page.indexOf("{data.items.map("),
    page.indexOf("<WorshipSummary"),
  );

  it("abre cada canción en una hoja con tono y voces primero y Subir, Bajar y Quitar al final", () => {
    expect(card).toContain("<SongRowSheet");
    expect(card).not.toContain("song-card-head");
    expect(card).not.toContain("Más acciones de");
    for (const kept of [
      "action={moveSong}",
      "action={removeSong}",
      "¿Quitar la canción del setlist?",
      'confirmLabel: "Quitar canción"',
    ])
      expect(card).toContain(kept);
    const voices = card.indexOf("<SongVoices");
    expect(voices).toBeGreaterThan(0);
    expect(card.indexOf("action={moveSong}")).toBeGreaterThan(voices);
    expect(card.indexOf("action={removeSong}")).toBeGreaterThan(
      card.indexOf("action={moveSong}"),
    );
  });

  it("deja «Compartir» como única acción principal, en la barra fija", () => {
    const bar = page.indexOf("setlist-actionbar");
    expect(bar).toBeGreaterThan(page.indexOf("</WorshipSummary>"));
    expect(page.indexOf("action={shareRepertoire}")).toBeGreaterThan(
      page.indexOf("</WorshipSummary>"),
    );
    expect(page.match(/action=\{shareRepertoire\}/g)).toHaveLength(1);
  });

  it("deja una fila por canción: número, título, tono y voces", () => {
    expect(card).toContain("songRowDetail(");
    expect(card).not.toContain("<SongKeyPicker");
    expect(card).toContain("Nota interna");
    // El cifrado se edita en la canción, donde se guarda con su tono.
    expect(card).not.toContain('name="chords"');
    expect(card).toContain("Editar acordes");
  });
});

describe("Tono y Voces en un solo formulario", () => {
  it("un único «Guardar» cubre el tono y las voces, con el mismo rótulo", () => {
    const html = render();
    expect(html.match(/<form/g)).toHaveLength(1);
    expect(html.match(/type="submit"/g)).toHaveLength(1);
    expect(html).toContain("Guardar");
    expect(html).not.toContain("Guardar voces");
    expect(html).not.toContain("Guardar tono");
    expect(html).toContain('name="key"');
    expect(html).toContain('<option value="D" selected="">D</option>');
    expect(html).toContain('name="voice"');
    expect(html).toContain('name="expectedVersion" value="3"');
    expect(html).toContain(`name="songId" value="${song}"`);
    for (const label of ["Tono", "Voces", "Voz 1"])
      expect(html).toMatch(new RegExp(`class="song-label"[^>]*>${label}(<| )`));
    expect(html).toContain("hasta tres, opcional");
  });

  // Inside the song is where the phone changes the key (29/12/2026).
  it("un tono viejo, fuera de la lista, sigue elegido y se puede cambiar", () => {
    const html = render(true, people, "Re");
    expect(html).toContain('<option value="Re" selected="">Re</option>');
    expect(html).toContain('<option value="D">D</option>');
  });

  it("cada voz se quita con «Quitar voz N»", () => {
    const html = render();
    expect(html).toContain('aria-label="Quitar voz 1"');
    expect(html).toMatch(/>Quitar voz<\/button>/);
    expect(html).not.toMatch(/>Quitar<\/button>/);
  });

  it("sin personas para elegir sigue pudiendo guardar el tono", () => {
    const html = render(true, []);
    expect(html).toContain('name="key"');
    expect(html).not.toContain('name="voice"');
    expect(html).toContain("Todavía no hay personas en A&amp;A");
  });

  it("quien no puede editar no ve el formulario", () => {
    const html = render(false);
    expect(html).not.toContain("<form");
    expect(html).toContain("Voces: Ana Martínez");
  });
});

describe("el guardado único", () => {
  const form = (key: string, voices: string[], version = "3") => {
    const data = new FormData();
    data.set("meetingId", meeting);
    data.set("songId", song);
    data.set("key", key);
    data.set("expectedVersion", version);
    for (const v of voices) data.append("voice", v);
    return data;
  };
  const view = (scope = "music") => ({
    error: null,
    data: {
      scope,
      version: 3,
      locked: false,
      canWrite: true,
      canShare: true,
      blocks: [],
      items: [
        { songId: song, blockKey: block, key: "C", title: "A", position: 0 },
        { songId: other, blockKey: block, key: "G", title: "B", position: 1 },
      ],
    },
  });
  beforeEach(() => {
    vi.clearAllMocks();
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      client: { rpc: m.rpc },
    });
    m.rpc.mockImplementation(async (fn: string) =>
      fn === "get_repertoire" ? view() : { error: null },
    );
  });

  it("guarda el tono y las voces con los mismos pasos de siempre", async () => {
    await expect(saveSongToneVoices(form("Bb", [p1, p2]))).rejects.toThrow(
      "?ok=tono-voces",
    );
    expect(m.rpc).toHaveBeenCalledWith("save_repertoire", {
      p_meeting: meeting,
      p_items: [
        { songId: song, blockKey: block, key: "Bb" },
        { songId: other, blockKey: block, key: "G" },
      ],
      p_playlist: null,
      p_expected_version: 3,
    });
    expect(m.rpc).toHaveBeenCalledWith("save_song_lead_voices", {
      p_meeting: meeting,
      p_song: song,
      p_people: [p1, p2],
    });
  });

  it("las voces vacías o repetidas se descartan", async () => {
    await expect(
      saveSongToneVoices(form("C", [p1, "", p1, p2])),
    ).rejects.toThrow("?ok=tono-voces");
    expect(m.rpc).toHaveBeenCalledWith(
      "save_song_lead_voices",
      expect.objectContaining({ p_people: [p1, p2] }),
    );
  });

  it("con el tono sin cambios no vuelve a guardar el repertorio", async () => {
    await expect(saveSongToneVoices(form("C", [p1]))).rejects.toThrow(
      "?ok=tono-voces",
    );
    expect(m.rpc).not.toHaveBeenCalledWith(
      "save_repertoire",
      expect.anything(),
    );
    expect(m.rpc).toHaveBeenCalledWith(
      "save_song_lead_voices",
      expect.objectContaining({ p_people: [p1] }),
    );
  });

  it("con un tono viejo guarda las voces y no lo borra; uno nuevo así se rechaza", async () => {
    const old = view();
    old.data.items[0].key = "Re";
    m.rpc.mockImplementation(async (fn: string) =>
      fn === "get_repertoire" ? old : { error: null },
    );
    await expect(saveSongToneVoices(form("Re", [p1]))).rejects.toThrow(
      "?ok=tono-voces",
    );
    expect(m.rpc).not.toHaveBeenCalledWith(
      "save_repertoire",
      expect.anything(),
    );
    await expect(saveSongToneVoices(form("Sol", [p1]))).rejects.toThrow(
      "?error=tono",
    );
  });

  it("quien no puede editar recibe el mismo rechazo y no se escribe nada", async () => {
    m.rpc.mockImplementation(async (fn: string) =>
      fn === "get_repertoire" ? view("consulta") : { error: null },
    );
    await expect(saveSongToneVoices(form("Bb", [p1]))).rejects.toThrow(
      "?error=permiso",
    );
    expect(m.rpc).not.toHaveBeenCalledWith(
      "save_repertoire",
      expect.anything(),
    );
    expect(m.rpc).not.toHaveBeenCalledWith(
      "save_song_lead_voices",
      expect.anything(),
    );
  });

  it("una versión vieja devuelve el conflicto de siempre sin tocar las voces", async () => {
    await expect(saveSongToneVoices(form("Bb", [p1], "2"))).rejects.toThrow(
      "?error=conflicto",
    );
    expect(m.rpc).not.toHaveBeenCalledWith(
      "save_song_lead_voices",
      expect.anything(),
    );
  });

  it("un tono inválido o una cuarta voz no escriben nada", async () => {
    await expect(saveSongToneVoices(form("H", [p1]))).rejects.toThrow(
      "?error=tono",
    );
    const four = Array.from(
      { length: 4 },
      (_, i) => `${p1.slice(0, -2)}${20 + i}`,
    );
    await expect(saveSongToneVoices(form("Bb", four))).rejects.toThrow(
      "?error=voces",
    );
    expect(m.rpc).not.toHaveBeenCalledWith(
      "save_repertoire",
      expect.anything(),
    );
    expect(m.rpc).not.toHaveBeenCalledWith(
      "save_song_lead_voices",
      expect.anything(),
    );
  });

  it("si la base rechaza las voces explica el motivo de siempre", async () => {
    m.rpc.mockImplementation(async (fn: string) =>
      fn === "get_repertoire"
        ? view()
        : fn === "save_song_lead_voices"
          ? { error: { message: "Forbidden" } }
          : { error: null },
    );
    await expect(saveSongToneVoices(form("Bb", [p1]))).rejects.toThrow(
      "?error=",
    );
  });
});

describe("el estilo de la tarjeta", () => {
  const css = readAppCss();
  const rule = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThanOrEqual(0);
    return css.slice(at, css.indexOf("}", at));
  };

  it("campos y botones de 44 px, filas alineadas abajo y 8/16 px de aire", () => {
    expect(rule(".song-setup select")).toMatch(/height:\s*44px/);
    expect(rule(".song-setup .button")).toMatch(/min-height:\s*44px/);
    expect(rule(".song-voice-row")).toMatch(/align-items:\s*end/);
    expect(rule(".song-group")).toMatch(/gap:\s*var\(--space-2\)/);
    expect(rule(".song-setup")).toMatch(/gap:\s*var\(--space-4\)/);
    expect(rule(".song-label")).toMatch(/font-weight/);
  });
});

// Measured on the phone 09/12/2026: «Equipo del día» touched the song list
// (0 px); sections are 16 px apart (DESIGN.md › Estándar de pantalla).
it("the song list keeps 16 px from the day team panel", () => {
  const css = readAppCss();
  expect(css).toMatch(
    /\.main\.estandar \.repertoire-cards\s*\{[^}]*margin-top:\s*var\(--space-4\)/,
  );
});

// Measured on the phone 09/12/2026: a fieldset legend is not a grid item, so
// «Voces» touched «+ voz» (0 px); it needs its own 8 px.
it("the Voces legend keeps 8 px from its first row", () => {
  const css = readAppCss();
  expect(css).toMatch(
    /\.song-group > legend\s*\{[^}]*margin-bottom:\s*var\(--space-2\)/,
  );
});

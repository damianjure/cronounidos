import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), redirect: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", client: { rpc: m.rpc } }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: m.redirect,
  useRouter: () => ({}),
}));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  saveDayAnswers: vi.fn(),
}));
import { addLink } from "../src/app/(interno)/material/[id]/actions";
import { saveGroupSong } from "../src/app/(interno)/repertorio/[id]/actions";
import { DayAnswers } from "@/components/availability/day-answers";

const id = "00000000-0000-4000-8000-0000000000a1";
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries({
    meetingId: id,
    blockKey: id,
    ...values,
  }))
    data.set(k, v);
  return data;
};

// React resets a form after its action, so a refused save emptied it: in «Mis
// datos» the next save stored the old name and said «Datos guardados».
it.each([
  "src/components/profile-form.tsx",
  "src/components/songs/song-media-form.tsx",
  "src/components/songs/song-details-form.tsx",
  "src/components/meeting/my-message.tsx",
  "src/components/cross-team-request.tsx",
  "src/components/program-invitations.tsx",
  "src/components/team/invite-person-form.tsx",
])("%s keeps what was typed when it is refused", (file) => {
  expect(readFileSync(file, "utf8")).toMatch(
    /onReset=\{\(event\) =>[\s\S]{0,200}?event\.preventDefault\(\)/,
  );
});

describe("Material: a refusal is answered to the form", () => {
  it("says why a link was refused, without leaving the page", async () => {
    m.rpc.mockResolvedValueOnce({
      error: { code: "CU412", message: "Invalid link" },
    });
    await expect(
      addLink(form({ label: "Fondo", url: "http://ejemplo.invalid" })),
    ).resolves.toEqual({
      message: "Usá un enlace https válido, sin usuario ni contraseña.",
    });
    expect(m.redirect).not.toHaveBeenCalled();
  });

  it("does the same with the song of a group, now in the Setlist", async () => {
    m.rpc.mockResolvedValueOnce({
      error: { code: "42501", message: "Forbidden" },
    });
    await expect(
      saveGroupSong(form({ title: "Tema", lyrics: "Letra" })),
    ).resolves.toEqual({ message: "No tenés permiso para hacer esto." });
    expect(m.redirect).not.toHaveBeenCalled();
  });

  it("still comes back to the page when it was saved", async () => {
    m.rpc.mockResolvedValueOnce({ error: null });
    await addLink(form({ label: "Fondo", url: "https://ejemplo.invalid" }));
    expect(m.redirect).toHaveBeenCalledWith(`/material/${id}?ok=enlace`);
  });
});

it("Disponibilidad says «no puedo» on a day answered so in Inicio", () => {
  const html = renderToStaticMarkup(
    h(DayAnswers, {
      personId: id,
      mine: true,
      embedded: true,
      from: "2027-01-01",
      last: "2027-12-21",
      days: ["2027-01-10", "2027-01-17"],
      answers: {},
      told: { "2027-01-10": "no" },
      locked: [],
      trips: [],
      children: null,
    }),
  );
  expect(html).toContain("10 de enero: no puedo");
  expect(html).toContain("17 de enero: sin avisar");
});

import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
import { TalkbackQuestion, talkbackName } from "@/components/meeting/talkback";
import { setMeetingTalkback } from "@/lib/staffing-actions";
import { toneNames, toneKey } from "@/lib/activity-tone";
import { teamShortName } from "@/lib/team-short-name";
import type { Talkback } from "@/lib/staffing/board";

const meeting = "70000000-0000-4000-8000-000000000001";
const person = "70000000-0000-4000-8000-000000000003";
const ana = { id: person, name: "Ana Ficticia", roles: ["Batería"] };
const beto = { id: "b", name: "Beto Ficticio", roles: ["Bajo", "Voces"] };
const draw = (over: Partial<Talkback>) =>
  renderToStaticMarkup(
    <TalkbackQuestion
      meetingId={meeting}
      talkback={{
        teamId: "t",
        soundTeamId: "s",
        canSet: true,
        chosen: null,
        candidates: [ana, beto],
        ...over,
      }}
    />,
  );
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: null, error: null });
});

describe("«Quién hace Talkback»", () => {
  it("offers whoever holds a post and says it is still unset", () => {
    const html = draw({});
    expect(html).toContain("Falta elegir");
    expect(html).toContain("Ana Ficticia</button>");
    expect(html).toContain("Beto Ficticio</button>");
    expect(html).not.toContain("Nadie");
  });
  it("names the chosen one with their post and lets take them out", () => {
    const html = draw({ chosen: ana });
    expect(html).toContain("Ana Ficticia · Batería");
    expect(html).toContain("Nadie</button>");
    expect(talkbackName(beto)).toBe("Beto Ficticio · Bajo y Voces");
  });
  it("asks for the posts first when nobody holds one", () => {
    expect(draw({ candidates: [] })).toContain("Primero asigná los puestos.");
  });
  it("only tells it to whoever cannot choose, and nothing while unset", () => {
    const html = draw({ canSet: false, chosen: ana, candidates: [] });
    expect(html).toContain("Ana Ficticia · Batería");
    expect(html).not.toContain("<button");
    expect(draw({ canSet: false, candidates: [] })).toBe("");
  });
});

describe("setMeetingTalkback", () => {
  it.each([
    [person, person],
    ["", null],
  ])("saves «%s» through the database function", async (sent, saved) => {
    await expect(
      setMeetingTalkback(form({ meetingId: meeting, personId: sent })),
    ).rejects.toThrow(`REDIRECT /cronograma/${meeting}/personas?ok=1`);
    expect(m.rpc).toHaveBeenCalledWith("set_meeting_talkback", {
      p_meeting: meeting,
      p_person: saved,
    });
  });
  it("does not call the database with invalid data", async () => {
    await expect(
      setMeetingTalkback(form({ meetingId: "x", personId: person })),
    ).rejects.toThrow("REDIRECT");
    expect(m.rpc).not.toHaveBeenCalled();
  });
});

it("renaming Música and Transmisión moves no team to another color or icon", () => {
  const names = (music: string, stream: string) =>
    ["Multimedia", music, "Programa", "Sonido", "Sonido Stream", stream].map(
      (name, i) => ({ id: String(i), name }),
    );
  expect(toneNames(names("A&A", "Stream"))).toEqual(
    toneNames(names("Música", "Transmisión")),
  );
  expect(toneKey("A&A")).toBe("musica");
  expect(toneKey("Stream")).toBe("transmision");
  expect(teamShortName("A&A")).toEqual({ text: "A&A", icon: "music" });
  expect(teamShortName("Stream").text).toBe("Stream");
});

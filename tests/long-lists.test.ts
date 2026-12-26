// Every list a church can grow past the database row cap is read whole.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.access,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  usePathname: () => "/personas",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import People from "../src/app/(interno)/personas/page";
import { loadCatalog } from "../src/lib/editor/server";
import { loadPorAprobar } from "../src/lib/por-aprobar";
import { loadParticipantsBoard } from "../src/lib/staffing/participants-board";
import { readPersonPrivate } from "../src/lib/person-private";
import { loadSongHistory } from "../src/components/songs/song-history";
import { cappedClient } from "./capped-client";

const many = <T>(n: number, row: (i: number) => T) =>
  Array.from({ length: n }, (_, i) => row(i));
const uuid = (i: number) =>
  `11111111-1111-4111-8111-${String(i).padStart(12, "0")}`;
const person = (i: number) => ({
  id: uuid(i),
  first_name: `Persona${i}`,
  last_name: "Ficticia",
  active: true,
});

function signIn(stub: ReturnType<typeof cappedClient>) {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: uuid(0) },
    client: stub.client,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("editor catalog", () => {
  const rows = () => ({
    people: many(1005, person),
    songs: many(1005, (i) => ({
      id: uuid(i),
      title: `Canción ${i}`,
      artist: null,
      spotify_url: null,
      youtube_url: null,
    })),
  });
  const allowed = { rpc: () => true };

  it("lists every person and song", async () => {
    signIn(cappedClient(rows(), allowed));
    const catalog = await loadCatalog();
    expect(catalog.people).toHaveLength(1005);
    expect(catalog.songs).toHaveLength(1005);
  });

  it("fails when a later page fails", async () => {
    signIn(cappedClient(rows(), { ...allowed, failSecondPage: "people" }));
    await expect(loadCatalog()).rejects.toThrow("catálogo people");
  });

  it("knows the teams of each person, to tell same names apart", async () => {
    signIn(
      cappedClient(
        {
          people: many(2, person),
          teams: [{ id: uuid(9000), name: "Alabanza", active: true }],
          team_memberships: [{ team_id: uuid(9000), person_id: uuid(1) }],
        },
        allowed,
      ),
    );
    const catalog = await loadCatalog();
    expect(catalog.people.map((p) => p.teams ?? [])).toEqual([
      [],
      [uuid(9000)],
    ]);
  });

  it("marks the accounts no notice can reach because they are blocked", async () => {
    signIn(
      cappedClient(
        {
          people: many(3, person),
          unreachable_people: [
            { person_id: uuid(0), reason: "blocked" },
            { person_id: uuid(1), reason: "none" },
          ],
        },
        allowed,
      ),
    );
    const catalog = await loadCatalog();
    expect(catalog.people.map((p) => p.blocked ?? false)).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("asks once per table when everything fits", async () => {
    const stub = cappedClient({ people: many(3, person) }, allowed);
    signIn(stub);
    await loadCatalog();
    expect(stub.of("people")).toHaveLength(1);
    expect(stub.of("people")[0].range).toBeNull();
  });
});

describe("personas", () => {
  const team = uuid(9000);
  const rows = () => ({
    people: many(1005, person),
    teams: [{ id: team, name: "Música", active: true, area_key: "music" }],
    team_memberships: many(1005, (i) => ({
      id: uuid(i),
      team_id: team,
      person_id: uuid(i),
    })),
  });
  const options = {
    rpc: (name: string) =>
      name === "can_view_people" || name === "has_permission"
        ? true
        : name === "directory_team_references"
          ? []
          : false,
  };
  const render = async () =>
    renderToStaticMarkup(await People({ searchParams: Promise.resolve({}) }));

  it("shows the person past the cap", async () => {
    signIn(cappedClient(rows(), options));
    expect(await render()).toContain("Persona1004");
  });

  it("reads whole every table it lists", async () => {
    const tables = [
      "team_member_roles",
      "people",
      "teams",
      "roles",
      "team_memberships",
      "person_contacts",
      "memberships",
    ];
    const stub = cappedClient(
      Object.fromEntries(
        tables.map((t) => [
          t,
          many(1005, (i) => ({
            ...person(i),
            name: `Fila${i}`,
            team_id: team,
            person_id: uuid(i),
            role_id: uuid(i),
            area_key: null,
          })),
        ]),
      ),
      options,
    );
    signIn(stub);
    await render();
    for (const table of tables)
      expect(
        stub.of(table).some((r) => r.range?.[0] === 1000),
        table,
      ).toBe(true);
  });

  it("fails when a later page of people fails", async () => {
    signIn(cappedClient(rows(), { ...options, failSecondPage: "people" }));
    await expect(render()).rejects.toThrow("No se pudo cargar el directorio.");
  });
});

describe("other long lists", () => {
  it("«Por aprobar» sees the account past the cap", async () => {
    const stub = cappedClient(
      {
        memberships: many(1005, (i) => ({
          id: uuid(i),
          user_id: uuid(i),
          status: "approved",
          profiles: { display_name: `Cuenta ${i}`, person_id: null },
        })),
      },
      { rpc: () => [] },
    );
    const data = await loadPorAprobar(stub.client as never, "org", "me");
    expect(data.unlinked).toHaveLength(1005);
  });

  it("the participants board fails when a later page of people fails", async () => {
    const { client } = cappedClient(
      { people: many(1005, person) },
      { rpc: () => [], failSecondPage: "people" },
    );
    await expect(
      loadParticipantsBoard(
        { client, orgId: "org" } as never,
        "meeting",
        async () => ({ revisionId: null }),
      ),
    ).rejects.toThrow("No se pudieron consultar las personas.");
  });

  it("birthdays and notes are whole", async () => {
    const stub = cappedClient({
      person_birthdays: many(1005, (i) => ({
        person_id: uuid(i),
        day: 1,
        month: 1,
        year: null,
      })),
      person_notes: many(1005, (i) => ({ person_id: uuid(i), note: "x" })),
    });
    const out = await readPersonPrivate(stub.client as never, "org");
    expect(out.get(uuid(1004))?.note).toBe("x");
    expect(out.get(uuid(1004))?.birthday).not.toBeNull();
  });

  it("song history reaches the use past the cap", async () => {
    const stub = cappedClient({
      block_songs: many(1005, (i) => ({
        song_id: uuid(1),
        meeting_blocks: {
          meeting_revisions: {
            meeting_id: uuid(i),
            local_date: i === 1004 ? "2026-12-01" : "2025-01-01",
            published_at: "2026-01-01T00:00:00Z",
            meetings: { title: "Reunión", date: "2026-01-01" },
          },
        },
      })),
    });
    const history = await loadSongHistory(stub.client as never, "org", [
      uuid(1),
    ]);
    expect(history.get(uuid(1))?.[0].meetingId).toBe(uuid(1004));
  });
});

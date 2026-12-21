import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { loadDisponibilidadPending } from "@/lib/respuestas";

const team = (id: string, date: string, answer = "pending") => ({
  team_id: id,
  team_name: "Música",
  date,
  answer,
  auto_absence: false,
  responded_at: null,
  role_name: null,
});

const client = (rows: unknown[]) =>
  ({
    rpc: async (name: string) => ({
      data: name === "list_my_availability_requests" ? rows : [],
      error: null,
    }),
  }) as unknown as SupabaseClient;

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("Mi servicio counts availability questions per team", () => {
  it("three days asked by one team are one question", async () => {
    const rows = [
      team(A, "2027-01-10"),
      team(A, "2027-01-13"),
      team(A, "2027-01-17"),
    ];
    expect(await loadDisponibilidadPending(client(rows))).toBe(1);
  });

  it("two teams asking are two questions; answered days do not count", async () => {
    const rows = [
      team(A, "2027-01-10"),
      team(A, "2027-01-13", "can"),
      team(B, "2027-01-17"),
      team(B, "2027-01-24", "cannot"),
    ];
    expect(await loadDisponibilidadPending(client(rows))).toBe(2);
  });
});

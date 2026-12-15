import { NextResponse } from "next/server";
import {
  offlineIdentityCookie,
  revokedOfflineCookies,
} from "@/lib/offline/identity";
import { z } from "zod";
import { accessContext } from "@/lib/auth";
import { calendarAssignment } from "@/lib/calendar/ics";
import { listFilters } from "@/lib/schedule-list";
import { loadOfflineMeetings } from "@/lib/offline/meetings";
import { offlineSnapshot } from "@/lib/offline/model";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const NEXT_MEETINGS = 3;
// Source of the read-only offline copy. Everything goes through the caller's
// own RLS-bound client and the strict allow-list in offline/model.ts.
export async function GET() {
  const access = await accessContext();
  if (access.state !== "approved") {
    const response = new NextResponse(null, { status: 401, headers });
    revokedOfflineCookies().forEach((cookie) => response.cookies.set(cookie));
    return response;
  }
  const [mine, upcoming] = await Promise.all([
    access.client.rpc("my_assignment_calendar"),
    access.client
      .from("meeting_list")
      .select("id")
      .eq("org_id", access.orgId)
      .eq("status", "published")
      .gte("date", listFilters({}).today)
      .order("date")
      .order("id")
      .limit(NEXT_MEETINGS),
  ]);
  const own = z.array(calendarAssignment).safeParse(mine.data);
  if (mine.error || !own.success || upcoming.error)
    return new Response(null, { status: 500, headers });
  // As before, an incomplete profile gets no program: the pages send that
  // person to complete it first.
  const meetings =
    access.profileComplete === false
      ? []
      : await loadOfflineMeetings(
          access.client,
          access.orgId,
          (upcoming.data ?? []).map((row) => row.id),
        );
  if (!meetings) return new Response(null, { status: 500, headers });
  const snapshot = offlineSnapshot.safeParse({
    version: 1,
    userId: access.user.id,
    syncedAt: new Date().toISOString(),
    mine: own.data,
    meetings,
  });
  if (!snapshot.success) return new Response(null, { status: 500, headers });
  const response = NextResponse.json(snapshot.data, { headers });
  response.cookies.set(offlineIdentityCookie(snapshot.data));
  return response;
}

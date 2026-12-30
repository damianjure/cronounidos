import "server-only";
import { cache } from "react";
import { requireAccess } from "@/lib/auth";
import { seriesLabel, type MeetingSeries } from "@/lib/meeting-title";

type Client = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>["client"];

/** What the meeting's card says besides `MeetingNav`; null is left out. */
export type MeetingFacts = {
  durationSeconds: number | null;
  /** «Raíces N.º 1». */
  series: string | null;
};

/**
 * E19 T8: name and number of the series, in the internal view only (the public
 * agenda shows neither: P13). RLS decides who reads it; a failed read hides it.
 */
export async function readSeries(
  client: Client,
  seriesId: string | null | undefined,
  number: number | null,
): Promise<MeetingSeries | null> {
  if (!seriesId) return null;
  const row = await client
    .from("series")
    .select("title")
    .eq("id", seriesId)
    .maybeSingle();
  const title = row.data?.title as string | undefined;
  return title ? { title, number } : null;
}

/** The published program, or the draft while there is none: like `meeting_list`. */
async function readDuration(client: Client, revisionId: string | null) {
  if (!revisionId) return null;
  const { data, error } = await client
    .from("meeting_blocks")
    .select("duration_seconds")
    .eq("revision_id", revisionId);
  if (error || !data) return null;
  return data.reduce(
    (sum, row) => sum + ((row.duration_seconds as number | null) ?? 0),
    0,
  );
}

/** Length of one version of the program; null when it cannot be read. */
export async function loadRevisionDuration(revisionId: string) {
  try {
    const access = await requireAccess();
    if (access.state !== "approved") return null;
    return await readDuration(access.client, revisionId);
  } catch {
    return null;
  }
}

/** Length and series for the card. It never breaks the screen that asks. */
export const loadMeetingFacts = cache(
  async (id: string): Promise<MeetingFacts> => {
    const none = { durationSeconds: null, series: null };
    try {
      const access = await requireAccess();
      if (access.state !== "approved") return none;
      const { data } = await access.client
        .from("meetings")
        .select(
          "series_id,series_number,published_revision_id,draft_revision_id",
        )
        .eq("id", id)
        .maybeSingle();
      if (!data) return none;
      const [durationSeconds, series] = await Promise.all([
        readDuration(
          access.client,
          data.published_revision_id ?? data.draft_revision_id,
        ),
        readSeries(access.client, data.series_id, data.series_number),
      ]);
      return { durationSeconds, series: seriesLabel(series) };
    } catch {
      return none;
    }
  },
);

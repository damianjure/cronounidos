import { notFound } from "next/navigation";
import { FlashToast } from "@/components/flash-toast";
import {
  EditorPermissionDeniedError,
  canPublish as loadCanPublish,
  loadReview,
  loadSnapshot,
  MeetingNotFoundError,
  loadCatalog,
} from "@/lib/editor/server";
import { EditorTabs } from "@/components/editor/editor-tabs";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { requireAccess } from "@/lib/auth";
import {
  ParallelPrograms,
  type ParallelData,
} from "@/components/editor/parallel-programs";
import { argentinaDate } from "@/lib/schedule-list";
import { LiveChangesPanel } from "@/components/live/live-changes-panel";
import { liveChangeHistory, livePendingChanges } from "@/lib/live/model";
export const metadata = { title: "Editor de reunión" };

export default async function Editor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    block?: string;
    paralelo?: string;
    creada?: string;
  }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let snapshot: Awaited<ReturnType<typeof loadSnapshot>>;
  let catalog: Awaited<ReturnType<typeof loadCatalog>>;
  let access: Awaited<ReturnType<typeof requireAccess>>;
  let canPublish: boolean;
  let review: Awaited<ReturnType<typeof loadReview>>;
  try {
    [snapshot, catalog, access, canPublish, review] = await Promise.all([
      loadSnapshot(id),
      loadCatalog(),
      requireAccess(),
      loadCanPublish(),
      loadReview(id),
    ]);
  } catch (error) {
    if (
      error instanceof EditorPermissionDeniedError ||
      error instanceof MeetingNotFoundError
    )
      notFound();
    throw error;
  }
  // Future marked days only; RLS limits rows to people this session can assign.
  const away =
    access.state === "approved"
      ? await access.client
          .from("person_unavailability")
          .select("person_id,starts_on,ends_on")
          .gte("ends_on", argentinaDate())
      : { data: [], error: null };
  if (away.error) throw new Error("No se pudo consultar la disponibilidad.");
  // «Crear persona» is offered only to who can already create people.
  const canCreatePerson =
    access.state === "approved" &&
    (
      await access.client.rpc("has_permission", {
        p_org: access.orgId,
        p_permission: "assign",
        p_team: null,
      })
    ).data === true;
  // Only a main program has parallel programs; a child answers Forbidden.
  const parallel =
    access.state === "approved"
      ? await access.client.rpc("parallel_programs", { p_parent: id })
      : null;
  const isMain =
    !!parallel &&
    !parallel.error &&
    Array.isArray((parallel.data as ParallelData | null)?.programs);
  const canAddParallel =
    isMain &&
    access.state === "approved" &&
    (
      await access.client.rpc("has_permission", {
        p_org: access.orgId,
        p_permission: "plan",
        p_team: null,
      })
    ).data === true;
  // E15 T7: once the meeting is live, who leads it can send changes to the live.
  const liveRow =
    access.state === "approved"
      ? await access.client
          .from("meeting_live_state")
          .select("status")
          .eq("meeting_id", id)
          .maybeSingle()
      : null;
  const liveStatus =
    liveRow?.data?.status === "running" ||
    liveRow?.data?.status === "interrupted"
      ? liveRow.data.status
      : null;
  let liveChanges: {
    pending: ReturnType<typeof livePendingChanges.parse>;
    history: ReturnType<typeof liveChangeHistory.parse>;
  } | null = null;
  if (liveStatus && access.state === "approved") {
    // The history answers only to who can lead the live: that is who may send.
    const history = await access.client.rpc("get_live_change_history", {
      p_meeting: id,
    });
    const parsedHistory = history.error
      ? null
      : liveChangeHistory.safeParse(history.data);
    if (parsedHistory?.success) {
      const pending = await access.client.rpc("get_live_pending_changes", {
        p_meeting: id,
      });
      const parsedPending = pending.error
        ? null
        : livePendingChanges.safeParse(pending.data);
      liveChanges = {
        pending: parsedPending?.success
          ? parsedPending.data
          : { pending: false },
        history: parsedHistory.data,
      };
    }
  }
  return (
    <>
      {query.creada === "1" && <FlashToast message="Borrador creado" />}
      <MeetingEditor
        tabs={<EditorTabs id={id} />}
        initial={snapshot}
        catalog={catalog}
        initialBlock={query.block}
        unavailability={away.data ?? []}
        canCreatePerson={canCreatePerson}
        canPublish={canPublish}
        initialReview={review}
      />
      {liveStatus && liveChanges && (
        <LiveChangesPanel
          meetingId={id}
          liveStatus={liveStatus}
          canSend
          initial={liveChanges.pending}
          history={liveChanges.history}
          timezone={snapshot.metadata.timezone}
        />
      )}
      {/* Secondary block: the title and activities come first (V2 E13 · S7). */}
      {isMain && (
        <ParallelPrograms
          parentId={id}
          data={parallel.data as ParallelData}
          canAdd={canAddParallel}
          error={query.paralelo}
        />
      )}
    </>
  );
}

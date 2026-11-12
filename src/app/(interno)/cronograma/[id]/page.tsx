import { notFound } from "next/navigation";
import { FlashToast } from "@/components/flash-toast";
import {
  EditorPermissionDeniedError,
  canPublish as loadCanPublish,
  loadReview,
  loadSnapshot,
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
    if (error instanceof EditorPermissionDeniedError) notFound();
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

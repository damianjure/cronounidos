import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/access-denied";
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
export const metadata = { title: "Editor de reunión" };

export default async function Editor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ block?: string }>;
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
    if (error instanceof EditorPermissionDeniedError)
      return <AccessDenied reason={error.reason} />;
    throw error;
  }
  // Future marked days only; RLS limits rows to people this session can assign.
  const away =
    access.state === "approved"
      ? await access.client
          .from("person_unavailability")
          .select("person_id,starts_on,ends_on")
          .gte("ends_on", new Date().toISOString().slice(0, 10))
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
  return (
    <>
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
    </>
  );
}

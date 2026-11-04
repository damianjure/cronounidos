import Link from "next/link";
import { Eye, Radio, Users } from "lucide-react";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/access-denied";
import {
  EditorPermissionDeniedError,
  loadSnapshot,
  loadCatalog,
} from "@/lib/editor/server";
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
  try {
    [snapshot, catalog, access] = await Promise.all([
      loadSnapshot(id),
      loadCatalog(),
      requireAccess(),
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
      <nav className="editor-shortcuts" aria-label="Accesos del cronograma">
        <Link href={`/cronograma/${id}/ver`}>
          <Eye size={18} aria-hidden="true" />
          Ver sin editar
        </Link>
        <Link href={`/cronograma/${id}/puestos`}>
          <Users size={18} aria-hidden="true" />
          Puestos
        </Link>
        <Link href={`/en-vivo/${id}`}>
          <Radio size={18} aria-hidden="true" />
          En vivo
        </Link>
      </nav>
      <MeetingEditor
        initial={snapshot}
        catalog={catalog}
        initialBlock={query.block}
        unavailability={away.data ?? []}
        canCreatePerson={canCreatePerson}
      />
    </>
  );
}

import { AccessDenied } from "@/components/access-denied";
import {
  editorContext,
  EditorPermissionDeniedError,
  loadCatalog,
} from "@/lib/editor/server";
import { NewMeetingForm } from "@/components/editor/new-meeting-form";
export const metadata = { title: "Nueva reunión" };

export default async function NewMeeting({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date } = await searchParams;
  const defaultDate =
    date &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T12:00:00Z`)) &&
    new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date
      ? date
      : undefined;
  let a: Awaited<ReturnType<typeof editorContext>>;
  try {
    a = await editorContext();
  } catch (error) {
    if (error instanceof EditorPermissionDeniedError)
      return <AccessDenied reason={error.reason} />;
    throw error;
  }
  const [catalog, result] = await Promise.all([
    loadCatalog(),
    a.client.from("meeting_templates").select("id,name").eq("org_id", a.orgId),
  ]);
  if (result.error) throw new Error("No se pudieron consultar las plantillas.");
  return (
    <NewMeetingForm
      defaultDate={defaultDate}
      types={catalog.meetingTypes}
      series={catalog.series}
      templates={result.data ?? []}
    />
  );
}

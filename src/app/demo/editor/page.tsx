import { requireDemoSession } from "@/lib/auth-pages";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { demoEditor } from "@/lib/editor/demo";
export const dynamic = "force-dynamic";
export const metadata = { title: "Demo del editor" };

export default async function Demo() {
  await requireDemoSession();
  const { snapshot, catalog } = demoEditor();
  return <MeetingEditor initial={snapshot} catalog={catalog} demo />;
}

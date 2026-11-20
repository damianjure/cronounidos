import { Suspense } from "react";
import { notFound } from "next/navigation";
import { EditorSkeleton } from "@/components/editor/editor-skeleton";
import { isUuid } from "@/lib/is-uuid";
import { EditorContent, type EditorQuery } from "./editor-content";
export const metadata = { title: "Editor de reunión" };

// The skeleton is the editor's own (Suspense here, never a loading.tsx in
// [id]: it would also cover live, close, teams and posts).
export default async function Editor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<EditorQuery>;
}) {
  const { id } = await params;
  const query = await searchParams;
  if (!isUuid(id)) notFound();
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditorContent id={id} query={query} />
    </Suspense>
  );
}

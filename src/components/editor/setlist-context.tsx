"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { EditorSetlist } from "@/lib/music/editor-setlist";

// The Setlist is read once with the meeting and reaches the rows and the detail
// of the activities by context, like the worship view: without a provider (demo,
// simple editor) they show the songs the programme already had.
const SetlistContext = createContext<EditorSetlist | null>(null);

export function SetlistProvider({
  value,
  children,
}: {
  value: EditorSetlist | null;
  children: ReactNode;
}) {
  return (
    <SetlistContext.Provider value={value}>{children}</SetlistContext.Provider>
  );
}

export const useSetlist = () => useContext(SetlistContext);

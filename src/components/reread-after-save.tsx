import { randomUUID } from "node:crypto";
import { RereadAfterSaveClient } from "@/components/reread-after-save-client";

/**
 * Goes in every page that exports `unstable_dynamicStaleTime`. The name of the
 * copy is made on the server, so a remembered copy keeps the one it had.
 */
export function RereadAfterSave() {
  return <RereadAfterSaveClient copy={randomUUID()} />;
}

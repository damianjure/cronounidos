import { revokeOfflineIdentity } from "@/lib/offline/identity";
import { deleteOfflineDatabase } from "@/lib/offline/store";

// SW-1: when the server ended the session (inactivity, suspension, another
// device) nobody went through "Sesión cerrada", so the read-only copy would stay
// on disk. Reaching the sign-in page means there is no session: drop it.
export async function sweepOfflineCopy(): Promise<boolean> {
  try {
    revokeOfflineIdentity();
  } catch {
    /* Cookie gate still fails closed when storage is denied. */
  }
  return deleteOfflineDatabase();
}

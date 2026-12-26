import { permissionRpc } from "@/lib/permission-rpc";

// No server imports: the cards of Inicio read these rules too.
type Client = Parameters<typeof permissionRpc>[0];

/**
 * A published meeting opens in «Ver» for who edits and cannot publish: the
 * editor would only tell them so. Only a clear «no» changes the link.
 */
export function opensViewOnly(meeting: {
  status: string;
  canPublish?: boolean;
}): boolean {
  return meeting.status === "published" && meeting.canPublish === false;
}

/** Undefined when it cannot be read: the links stay as they are. */
export async function readCanPublish(
  client: Client,
  orgId: string,
): Promise<boolean | undefined> {
  try {
    const { data, error } = await permissionRpc(
      client,
      "can_publish_meetings",
      { p_org: orgId },
    );
    return !error && typeof data === "boolean" ? data : undefined;
  } catch {
    return undefined;
  }
}

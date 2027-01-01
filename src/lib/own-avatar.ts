import { initials } from "@/lib/avatar";
import { loadBrowserClient } from "@/lib/supabase/browser-lazy";

export type OwnAvatar = { initials: string; url: string | null };

const LINK_SECONDS = 3600;
// Renewed before the signed link expires.
const REUSE_MS = 50 * 60_000;

// One reading for every copy of the avatar and every navigation: signing again
// gives the photo a new address, and the phone downloads it again. It belongs
// to one account: it is never used for another user id.
let last: {
  userId: string;
  at: number;
  read: Promise<{ avatar: OwnAvatar | null; complete: boolean }>;
} | null = null;

/** When nobody is signed in any more, or the profile was saved. */
export function forgetOwnAvatar() {
  last = null;
}

/** For the action that saves the profile: the next screen reads the photo and
 *  the initials again, also when saving ends in a redirect (a thrown error). */
export function thenForgetOwnAvatar<A extends unknown[], R>(
  save: (...args: A) => Promise<R>,
) {
  return async (...args: A): Promise<R> => {
    try {
      return await save(...args);
    } finally {
      forgetOwnAvatar();
    }
  };
}

export async function loadOwnAvatar(): Promise<OwnAvatar | null> {
  const client = await loadBrowserClient();
  // The session of this browser; what it may read is still decided by RLS.
  const { data, error } = await client.auth.getSession();
  if (error) return null;
  const userId = data.session?.user.id;
  if (!userId) {
    forgetOwnAvatar();
    return null;
  }
  if (last?.userId === userId && Date.now() - last.at < REUSE_MS)
    return (await last.read).avatar;
  const entry = { userId, at: Date.now(), read: read(client, userId) };
  last = entry;
  // An answer that failed is for this time only: the next navigation asks again.
  const drop = () => {
    if (last === entry) last = null;
  };
  try {
    const { avatar, complete } = await entry.read;
    if (!complete) drop();
    return avatar;
  } catch (failure) {
    drop();
    throw failure;
  }
}

async function read(
  client: Awaited<ReturnType<typeof loadBrowserClient>>,
  userId: string,
) {
  const { data } = await client
    .from("profiles")
    .select("first_name,last_name,display_name,avatar_path")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return { avatar: null, complete: false };
  const photo = data.avatar_path
    ? await client.storage
        .from("avatars")
        .createSignedUrl(data.avatar_path, LINK_SECONDS)
    : null;
  const url = photo?.data?.signedUrl ?? null;
  return {
    avatar: {
      initials: initials(
        data.first_name ?? "",
        data.last_name ?? "",
        data.display_name ?? "",
      ),
      url,
    },
    complete: !data.avatar_path || !!url,
  };
}

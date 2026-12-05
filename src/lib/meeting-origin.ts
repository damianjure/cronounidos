import { headers } from "next/headers";

/**
 * The origin of a screen of one meeting: its own `?volver=`, else the one of the
 * page it was submitted from when that page is of the same meeting (a form that
 * redirects loses the query).
 */
export async function meetingOrigin(id: string, volver: string | undefined) {
  if (volver) return volver;
  try {
    const referer = (await headers()).get("referer");
    if (!referer) return undefined;
    const url = new URL(referer);
    return url.pathname.startsWith(`/cronograma/${id}`)
      ? (url.searchParams.get("volver") ?? undefined)
      : undefined;
  } catch {
    // Outside a request there is no page to come from.
    return undefined;
  }
}

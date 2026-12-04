const UNREADABLE = "No pudimos revisar tu calendario. Probá de nuevo.";

/**
 * Gets a subscription link to hand to the phone's calendar. The link is shown
 * only once, so a new one replaces the old: ask first, and never replace when
 * it is unknown whether one exists. `null` means the person backed out.
 */
export async function connectCalendar({
  hasLink,
  confirm,
  create,
}: {
  hasLink: () => Promise<boolean | null>;
  confirm: () => Promise<boolean>;
  create: () => Promise<{ ok?: boolean; url?: string; message: string }>;
}): Promise<{ url: string } | { error: string } | null> {
  const existing = await hasLink();
  if (existing === null) return { error: UNREADABLE };
  if (existing && !(await confirm())) return null;
  const result = await create();
  return result.ok && result.url
    ? { url: result.url }
    : { error: result.message };
}

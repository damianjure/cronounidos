import type { NavAccess, NavContext } from "./nav";

/** The menu the server already knows, so the first paint has the sidebar. */
export type InitialNav = {
  access: Exclude<NavAccess, "loading" | "unavailable">;
  context: NavContext | null;
  userId: string | null;
};

/** What the root layout hands to the shell, as one promise. */
export type ShellStart = {
  initialNav: InitialNav | undefined;
  /** The support chat; null hides it (no number configured). */
  supportHref: string | null;
  /** The visual guide on this person's tour; null hides it (no address). */
  guideHref: string | null;
};

type ServerAccess =
  | { state: "unconfigured" }
  | { state: "anonymous" }
  | { state: "pending"; user: { id: string } }
  | { state: "approved"; user: { id: string } };

/**
 * Pure so it can be tested. Undefined leaves the decision to the browser, as
 * before: no Supabase, or an approved person whose roles could not be read.
 */
export function toInitialNav(
  access: ServerAccess,
  context: NavContext | null,
): InitialNav | undefined {
  if (access.state === "unconfigured") return undefined;
  if (access.state === "anonymous")
    return { access: "anonymous", context: null, userId: null };
  if (access.state === "pending")
    return { access: "pending", context: null, userId: access.user.id };
  if (!context) return undefined;
  return { access: "approved", context, userId: access.user.id };
}

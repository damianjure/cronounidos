"use client";
import { useEffect, useState } from "react";
import { loadBrowserClient } from "@/lib/supabase/browser-lazy";
import {
  loadNavContext,
  navAccessFor,
  primaryMembership,
} from "@/lib/nav-context";
import type { NavAccess, NavContext } from "@/lib/nav";
import type { InitialNav } from "@/lib/nav-initial";

// The menu is only a view of permissions (pages and RPCs enforce them), so a
// short reuse window avoids repeating these queries on every navigation.
const NAV_REUSE_MS = 60_000;
let lastNav: { userId: string; at: number; context: NavContext | null } | null =
  null;

export function useNavContext(
  path: string,
  initial?: InitialNav,
): {
  access: NavAccess;
  context: NavContext | null;
} {
  // The server's answer is the first state.
  const [state, setState] = useState<{
    access: NavAccess;
    context: NavContext | null;
  }>(
    initial
      ? { access: initial.access, context: initial.context }
      : { access: "loading", context: null },
  );
  useEffect(() => {
    let active = true;
    // The browser reuses the server's answer instead of asking again for the
    // next minute.
    if (initial?.access === "approved" && initial.userId && !lastNav)
      lastNav = {
        userId: initial.userId,
        at: Date.now(),
        context: initial.context,
      };
    (async () => {
      let signedIn = false;
      try {
        const client = await loadBrowserClient();
        const { data, error } = await client.auth.getSession();
        if (error) throw error;
        if (!data.session) {
          if (active)
            setState({
              access: navAccessFor(false, false, false),
              context: null,
            });
          return;
        }
        signedIn = true;
        const userId = data.session.user.id;
        if (
          lastNav?.userId === userId &&
          Date.now() - lastNav.at < NAV_REUSE_MS
        ) {
          if (active)
            setState({ access: "approved", context: lastNav.context });
          return;
        }
        const [membership, profile] = await Promise.all([
          primaryMembership(client, userId),
          client
            .from("profiles")
            .select("approved_at")
            .eq("user_id", userId)
            .maybeSingle(),
        ]);
        if (membership.error || profile.error)
          throw membership.error ?? profile.error;
        const access = navAccessFor(
          true,
          !!membership.data,
          !!profile.data?.approved_at,
        );
        if (access === "pending") {
          if (active) setState({ access, context: null });
          return;
        }
        const next = await loadNavContext(
          client,
          membership.data?.org_id,
          userId,
        );
        lastNav = { userId, at: Date.now(), context: next };
        if (!active) return;
        setState({ access: "approved", context: next });
      } catch {
        /* Keep navigation hidden until the session and approval state are verified.
           With a session, «Ingresar» is not offered (COMP-11); without one (no
           Supabase, no network for the session itself) it stays the guest header. */
        if (active)
          setState({
            access: signedIn ? "unavailable" : "loading",
            context: null,
          });
      }
    })();
    return () => {
      active = false;
    };
  }, [path, initial]);
  return state;
}

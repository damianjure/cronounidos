"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { loadNavContext, navAccessFor } from "@/lib/nav-context";
import type { NavAccess, NavContext } from "@/lib/nav";

export function useNavContext(path: string): {
  access: NavAccess;
  context: NavContext | null;
} {
  const [state, setState] = useState<{
    access: NavAccess;
    context: NavContext | null;
  }>({ access: "loading", context: null });
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const client = browserClient();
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
        const userId = data.session.user.id;
        const [membership, profile] = await Promise.all([
          client
            .from("memberships")
            .select("org_id")
            .eq("user_id", userId)
            .eq("status", "approved")
            .limit(1)
            .maybeSingle(),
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
        const next = await loadNavContext(client, membership.data?.org_id, userId);
        if (!active) return;
        setState({ access: "approved", context: next });
      } catch {
        /* Keep navigation hidden until the session and approval state are verified. */
        if (active) setState({ access: "loading", context: null });
      }
    })();
    return () => {
      active = false;
    };
  }, [path]);
  return state;
}

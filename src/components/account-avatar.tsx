"use client";

import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { initials } from "@/lib/avatar";
import { loadBrowserClient } from "@/lib/supabase/browser-lazy";
import { Avatar } from "./avatar";

export function AccountAvatar({ path }: { path: string }) {
  const [profile, setProfile] = useState<{
    initials: string;
    url: string | null;
  } | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      const client = await loadBrowserClient();
      const { data: auth } = await client.auth.getUser();
      if (!auth.user) return;
      const { data } = await client
        .from("profiles")
        .select("first_name,last_name,display_name,avatar_path")
        .eq("user_id", auth.user.id)
        .maybeSingle();
      if (!data) return;
      const name = initials(
        data.first_name ?? "",
        data.last_name ?? "",
        data.display_name ?? "",
      );
      const photo = data.avatar_path
        ? await client.storage
            .from("avatars")
            .createSignedUrl(data.avatar_path, 3600)
        : null;
      if (active)
        setProfile({ initials: name, url: photo?.data?.signedUrl ?? null });
    }
    // A failed refresh keeps what is already shown: dropping to the generic
    // icon made the avatar flip between initials and icon (V2 E13 · S10).
    load().catch(() => {});
    return () => {
      active = false;
    };
  }, [path]);
  return profile && (profile.url || profile.initials) ? (
    <Avatar
      url={profile.url}
      initials={profile.initials}
      size="sm"
      cssInitials
    />
  ) : (
    <UserRound size={20} aria-hidden="true" />
  );
}

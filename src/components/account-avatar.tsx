"use client";

import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { loadOwnAvatar, type OwnAvatar } from "@/lib/own-avatar";
import { Avatar } from "./avatar";

export function AccountAvatar({ path }: { path: string }) {
  const [profile, setProfile] = useState<OwnAvatar | null>(null);
  useEffect(() => {
    let active = true;
    // A failed refresh keeps what is already shown: dropping to the generic
    // icon made the avatar flip between initials and icon (V2 E13 · S10).
    loadOwnAvatar()
      .then((own) => {
        if (active && own) setProfile(own);
      })
      .catch(() => {});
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

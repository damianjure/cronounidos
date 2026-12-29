"use client";
import type { ComponentProps } from "react";
import { useTeamTone } from "@/components/activity-capsule";
import { Avatar } from "@/components/avatar";

/** A person's photo or initials, tinted with the color of their team. */
export function TeamAvatar({
  team,
  ...avatar
}: { team: string | null | undefined } & Omit<
  ComponentProps<typeof Avatar>,
  "tone"
>) {
  return <Avatar {...avatar} tone={useTeamTone()(team)} />;
}

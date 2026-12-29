"use client";
import {
  AudioLines,
  DoorOpen,
  HandHeart,
  Mic,
  Monitor,
  Music2,
  Users,
  Video,
} from "lucide-react";
import { useTeamTone } from "@/components/activity-capsule";
import { searchText } from "@/lib/editor/presentation";

/** The icon a team is known by; any other team gets the generic one. */
const ICONS = {
  bienvenida: DoorOpen,
  multimedia: Monitor,
  musica: Music2,
  programa: Mic,
  recepcion: HandHeart,
  sonido: AudioLines,
  "sonido stream": AudioLines,
  transmision: Video,
} as const;

/** A team's round mark: its color and its icon. The team's name goes beside. */
export function TeamDot({
  team,
  mine = false,
}: {
  team: string | null | undefined;
  /** The reader's own post, or a team that is ready: filled. */
  mine?: boolean;
}) {
  const tone = useTeamTone()(team);
  const Icon = ICONS[searchText(team ?? "") as keyof typeof ICONS] ?? Users;
  return (
    <span
      className="team-dot"
      data-team={tone}
      data-mine={mine || undefined}
      aria-hidden="true"
    >
      <Icon />
    </span>
  );
}

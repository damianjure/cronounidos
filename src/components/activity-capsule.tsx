"use client";
import { createContext, use, useContext, type ReactNode } from "react";
import { Clock, Coffee } from "lucide-react";
import { BlockIcon } from "@/components/editor/block-icon";
import {
  activityTone,
  DEFAULT_TONES,
  isBreak,
  toneKey,
  type TeamToneNames,
} from "@/lib/activity-tone";

type Source = TeamToneNames | null | Promise<TeamToneNames | null>;
const Tones = createContext<Source>(DEFAULT_TONES);

/**
 * The church's team colors for what is drawn inside. The internal layout hands
 * over the read without waiting for it, so no page is slower for its colors.
 */
export function TeamTonesProvider({
  tones,
  children,
}: {
  tones: Source;
  children: ReactNode;
}) {
  return <Tones.Provider value={tones}>{children}</Tones.Provider>;
}

/** Null: they could not be read, and the usual team names decide. */
function useTones() {
  const source = useContext(Tones);
  const tones =
    source && typeof (source as Promise<unknown>).then === "function"
      ? use(source as Promise<TeamToneNames | null>)
      : (source as TeamToneNames | null);
  return tones ?? DEFAULT_TONES;
}

/** `data-team` value for a team by its name, or «none». */
export function useTeamTone() {
  const tones = useTones();
  return (team: string | null | undefined) =>
    (team ? tones[toneKey(team)] : undefined) ?? "none";
}

/** `data-team` value for an activity: its team's tone, or «none». */
export function useActivityTone() {
  const tones = useTones();
  return (activity: Parameters<typeof activityTone>[0]) =>
    activityTone(activity, tones) ?? "none";
}

/** Room for a long activity, without leaving a hole under a short text. */
const capsuleHeight = (seconds: number) =>
  Math.round(46 + Math.min(60, seconds / 60) * 0.9);

/** An activity's round mark, where its length says nothing. */
export function ActivityDot({
  name,
  teams = [],
}: {
  name: string;
  teams?: (string | null | undefined)[];
}) {
  const tone = useActivityTone()({ name, teams });
  return (
    <span className="team-dot" data-team={tone} aria-hidden="true">
      <BlockIcon name={name} />
    </span>
  );
}

/** An activity's capsule: its team's color, its type's icon. */
export function ActivityCapsule({
  name,
  typeName,
  free = false,
  teams,
  mine = false,
  seconds,
  onClick,
}: {
  name: string;
  typeName?: string;
  free?: boolean;
  teams: (string | null | undefined)[];
  /** The reader takes part in it, or their team does: filled. */
  mine?: boolean;
  seconds: number;
  /** Pointer shortcut of the row's own button, which names the action. */
  onClick?: () => void;
}) {
  const tone = useActivityTone()({ name: typeName ?? name, free, teams });
  return (
    <span
      className="capsule"
      data-team={tone}
      data-mine={mine || undefined}
      style={{ minHeight: capsuleHeight(seconds) }}
      aria-hidden="true"
      onClick={onClick}
    >
      {free ? (
        <Clock className="block-icon" />
      ) : isBreak(name) ? (
        <Coffee className="block-icon" />
      ) : (
        <BlockIcon name={typeName ?? name} />
      )}
    </span>
  );
}

"use client";
import { useRef, useState, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { swipeReveal } from "@/lib/editor/swipe";

/** -1: the month before. 1: the next one. 0: it goes back to its place. */
export type Way = -1 | 0 | 1;

/** A quick flick counts even when it is short. In px per ms. */
const FLICK = 0.3;
/** How long the month takes to settle once the finger lets go. */
const SETTLE_MS = { min: 180, max: 340 };
/** It leaves at the finger's own speed and brakes: no jerk on letting go. */
export function settleEase(distance: number, velocity: number, ms: number) {
  const pace = distance ? (velocity * ms) / distance : 0;
  const start = 0.25 * Math.max(0.6, Math.min(3.6, pace));
  return `cubic-bezier(0.25, ${start.toFixed(2)}, 0.3, 1)`;
}

/** Where the month goes when the finger lets go. */
export function swipeWay(dx: number, dy: number, velocity: number): Way {
  const way = dx < 0 ? 1 : -1;
  const flicked = Math.abs(velocity) >= FLICK;
  // The last movement wins: dragged far and thrown back means «no».
  if (flicked && velocity < 0 !== dx < 0) return 0;
  if (flicked && Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.5)
    return way;
  return swipeReveal(dx, dy) === "none" ? 0 : way;
}

type Drag = {
  id: number;
  x: number;
  y: number;
  /** Where the month took hold of the finger; null until it is a sideways one. */
  from: number | null;
  dx: number;
  velocity: number;
  at: number;
};

/**
 * The month follows the finger with its neighbours beside it, and settles on
 * one of them. It is moved by hand (no render per frame); React only hears when
 * it starts, when the month is decided and when it lands. Up and down stays
 * with the page (`touch-action`), which ends the gesture with a cancel.
 */
export function useMonthSwipe({
  onLeave,
  onLand,
}: {
  /** Decided: time to ask for that month, while it still slides. */
  onLeave: (way: -1 | 1) => void;
  /** It arrived: that month is now the one in the middle. */
  onLand: (way: -1 | 1) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const landNow = useRef<(() => void) | null>(null);
  const [sliding, setSliding] = useState(false);

  const pane = (way: Way) =>
    way === 0
      ? null
      : track.current?.querySelector<HTMLElement>(`[data-way="${way}"]`);

  function place(dx: number) {
    const el = track.current;
    if (!el) return;
    el.style.transform = dx ? `translate3d(${dx}px, 0, 0)` : "";
    // A month may have one week more: what is below goes along with the finger.
    const side = pane(dx < 0 ? 1 : dx > 0 ? -1 : 0);
    const own = el.querySelector<HTMLElement>("[data-way='0']");
    if (!side || !own) return;
    const part = Math.min(1, Math.abs(dx) / Math.abs(side.offsetLeft || 1));
    el.style.height = `${own.offsetHeight + (side.offsetHeight - own.offsetHeight) * part}px`;
  }

  function settle(way: Way, dx: number, velocity = 0) {
    const el = track.current;
    if (!el) return;
    const side = pane(way);
    const to = side ? -side.offsetLeft : 0;
    const own = el.querySelector<HTMLElement>("[data-way='0']");
    const height = (side ?? own)?.offsetHeight ?? el.offsetHeight;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ms = calm
      ? 0
      : Math.max(SETTLE_MS.min, Math.min(SETTLE_MS.max, Math.abs(to - dx)));
    const motion = el.animate(
      [
        {
          transform: `translate3d(${dx}px, 0, 0)`,
          height: `${el.offsetHeight}px`,
        },
        { transform: `translate3d(${to}px, 0, 0)`, height: `${height}px` },
      ],
      {
        duration: ms,
        easing: settleEase(to - dx, velocity, ms),
        fill: "forwards",
      },
    );
    const land = () => {
      if (landNow.current !== land) return;
      landNow.current = null;
      // The new month is drawn in the middle and the track goes back to zero
      // before the next frame: nothing is seen to move.
      flushSync(() => {
        if (way) onLand(way);
        setSliding(false);
      });
      motion.cancel();
      el.style.transform = "";
      el.style.height = "";
    };
    landNow.current = land;
    motion.onfinish = land;
  }

  const handlers = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      drag.current = null;
      if (!event.isPrimary || event.pointerType === "mouse") return;
      if (landNow.current) {
        // One swipe after another: the finger landed on a cell that is about
        // to change, so the grid itself keeps the gesture.
        event.currentTarget.setPointerCapture(event.pointerId);
        landNow.current();
      }
      drag.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        from: null,
        dx: 0,
        velocity: 0,
        at: event.timeStamp,
      };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const now = drag.current;
      if (!now || now.id !== event.pointerId) return;
      if (now.from === null) {
        const dx = event.clientX - now.x;
        const dy = event.clientY - now.y;
        if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
        // From here on, so the month does not start with a hop.
        now.from = event.clientX;
        now.at = event.timeStamp;
        setSliding(true);
        return;
      }
      const dx = event.clientX - now.from;
      const ms = event.timeStamp - now.at;
      if (ms > 0)
        now.velocity = now.velocity * 0.4 + ((dx - now.dx) / ms) * 0.6;
      now.at = event.timeStamp;
      now.dx = dx;
      place(dx);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const now = drag.current;
      if (!now || now.id !== event.pointerId) return;
      drag.current = null;
      if (now.from === null) return;
      // A finger that stopped before letting go throws nothing.
      const velocity = event.timeStamp - now.at > 80 ? 0 : now.velocity;
      const way = swipeWay(
        event.clientX - now.x,
        event.clientY - now.y,
        velocity,
      );
      settle(way, now.dx, velocity);
      if (way) onLeave(way);
    },
    onPointerCancel(event: PointerEvent<HTMLElement>) {
      const now = drag.current;
      if (!now || now.id !== event.pointerId) return;
      drag.current = null;
      if (now.from !== null) settle(0, now.dx);
    },
  };
  return { track, sliding, handlers };
}

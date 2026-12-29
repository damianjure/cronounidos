"use client";
import { useTeamTone } from "@/components/activity-capsule";
import { useEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { useGuardedStack } from "@/components/ui/use-guarded-stack";

/**
 * Setlist (plan UI/UX 17/12/2026): one row per song. The row says the number,
 * the title and «Tono · voces» (and «Sin letra» only where it is missing); a
 * tap opens the sheet with the song's own forms, which the page passes in. On
 * the phone nothing shares the line of the title: all the rest goes under it,
 * and the key is changed in the sheet.
 * A saved or refused change redirects with `ok` / `error`: the sheet then
 * gives way to that notice instead of staying open over it. Closing it with
 * something typed and not saved asks first, from the X and from Back.
 */
export function SongRowSheet({
  number,
  title,
  detail,
  short,
  spoken,
  voicePending,
  noLyrics,
  subtitle,
  trailing,
  children,
}: {
  number: number;
  title: string;
  detail: string;
  /** The line of the phone, key first: «Re · Ana». */
  short: string;
  /** The line for screen readers, key included. */
  spoken: string;
  voicePending: boolean;
  noLyrics: boolean;
  subtitle: string;
  /**
   * Own control at the end of the row (the key), on the computer only: it is
   * not inside the row's button.
   */
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const sheet = useGuardedStack<true>(
    () =>
      Boolean(document.querySelector("dialog.detail-sheet form[data-typed]")),
    { description: "Lo que cambiaste de esta canción se pierde." },
  );
  const mobile = useMobileLayout();
  const music = useTeamTone()("Música");
  const params = useSearchParams();
  const forceRef = useRef(sheet.close);
  useEffect(() => {
    forceRef.current = sheet.close;
  });
  useEffect(() => {
    if (params.get("ok") || params.get("error")) forceRef.current();
  }, [params]);
  return (
    <>
      <div className="song-row-line">
        <button
          type="button"
          className="song-row"
          aria-label={`${number}. ${title}. ${spoken}${noLyrics ? ". Sin letra" : ""}. Abrir`}
          onClick={() => sheet.openRoot(true)}
        >
          <span
            className="song-row-number"
            data-team={music}
            aria-hidden="true"
          >
            {number}
          </span>
          <span className="song-row-text" aria-hidden="true">
            <strong>{title}</strong>
            <small data-pending={voicePending || undefined}>
              {mobile ? `${short}${noLyrics ? " · Sin letra" : ""}` : detail}
            </small>
          </span>
          {noLyrics && !mobile && (
            <span className="st" data-tone="warn" aria-hidden="true">
              Sin letra
            </span>
          )}
          <ChevronRight
            size={18}
            aria-hidden="true"
            className="tap-row-arrow"
          />
        </button>
        {!mobile && trailing}
      </div>
      {sheet.current && (
        <DetailSheet
          title={title}
          subtitle={subtitle}
          onClose={() => void sheet.leave()}
        >
          {children}
        </DetailSheet>
      )}
      {sheet.dialog}
    </>
  );
}

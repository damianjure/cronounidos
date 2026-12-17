"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";

/**
 * Setlist (plan UI/UX 17/12/2026): one row per song. The row says the number,
 * the title and «Tono · voces» (and «Sin letra» only where it is missing); a
 * tap opens the sheet with the song's own forms, which the page passes in.
 * A saved or refused change redirects with `ok` / `error`: the sheet then
 * gives way to that notice instead of staying open over it.
 */
export function SongRowSheet({
  number,
  title,
  detail,
  voicePending,
  noLyrics,
  subtitle,
  trailing,
  children,
}: {
  number: number;
  title: string;
  detail: string;
  voicePending: boolean;
  noLyrics: boolean;
  subtitle: string;
  /** Own control at the end of the row (the key): it is not inside the row's button. */
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const sheet = useDetailStack<true>();
  const params = useSearchParams();
  const close = useRef(sheet.close);
  useEffect(() => {
    close.current = sheet.close;
  });
  useEffect(() => {
    if (params.get("ok") || params.get("error")) close.current();
  }, [params]);
  return (
    <>
      <div className="song-row-line">
        <button
          type="button"
          className="song-row"
          aria-label={`${number}. ${title}. ${detail}${noLyrics ? ". Sin letra" : ""}. Abrir`}
          onClick={() => sheet.openRoot(true)}
        >
          <span className="song-row-number" aria-hidden="true">
            {number}
          </span>
          <span className="song-row-text" aria-hidden="true">
            <strong>{title}</strong>
            <small data-pending={voicePending || undefined}>{detail}</small>
          </span>
          {noLyrics && (
            <span className="pill" data-tone="pending" aria-hidden="true">
              Sin letra
            </span>
          )}
          <ChevronRight
            size={18}
            aria-hidden="true"
            className="tap-row-arrow"
          />
        </button>
        {trailing}
      </div>
      {sheet.current && (
        <DetailSheet
          title={title}
          subtitle={subtitle}
          onClose={() => sheet.close()}
        >
          {children}
        </DetailSheet>
      )}
    </>
  );
}

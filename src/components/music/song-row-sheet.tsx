"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { topEntryOwner } from "@/components/ui/use-back-dismiss";

/**
 * Setlist (plan UI/UX 17/12/2026): one row per song. The row says the number,
 * the title and «Tono · voces» (and «Sin letra» only where it is missing); a
 * tap opens the sheet with the song's own forms, which the page passes in.
 * A saved or refused change redirects with `ok` / `error`: the sheet then
 * gives way to that notice instead of staying open over it. Closing it with
 * something typed and not saved asks first, from the X and from Back.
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
  const [dialog, confirm] = useConfirm();
  // Already decided to close: saved, or chose to lose what was typed.
  const leavingRef = useRef(false);
  const closeRef = useRef<() => void>(undefined);
  const mayClose = () =>
    leavingRef.current ||
    !document.querySelector("dialog.detail-sheet form[data-typed]");
  const close = () => {
    leavingRef.current = true;
    closeRef.current?.();
  };
  const askingRef = useRef(false);
  const leave = async () => {
    if (mayClose()) return close();
    if (askingRef.current) {
      // Back over the question: it goes, the sheet stays.
      if (topEntryOwner(history.state) === "dialog") history.back();
      return;
    }
    askingRef.current = true;
    const lose = await confirm({
      title: "¿Cerrar sin guardar?",
      description: "Lo que cambiaste de esta canción se pierde.",
      confirmLabel: "Cerrar sin guardar",
      cancelLabel: "Seguir editando",
    });
    askingRef.current = false;
    if (lose) close();
  };
  const sheet = useDetailStack<true>(() => {
    if (mayClose()) return true;
    // Back already left the sheet's entry: ask once the stack is back on it.
    window.addEventListener("popstate", () => void leave(), { once: true });
    return false;
  });
  const params = useSearchParams();
  useEffect(() => {
    closeRef.current = sheet.close;
  });
  useEffect(() => {
    if (!params.get("ok") && !params.get("error")) return;
    leavingRef.current = true;
    closeRef.current?.();
  }, [params]);
  return (
    <>
      <div className="song-row-line">
        <button
          type="button"
          className="song-row"
          aria-label={`${number}. ${title}. ${detail}${noLyrics ? ". Sin letra" : ""}. Abrir`}
          onClick={() => {
            leavingRef.current = false;
            sheet.openRoot(true);
          }}
        >
          <span className="song-row-number" aria-hidden="true">
            {number}
          </span>
          <span className="song-row-text" aria-hidden="true">
            <strong>{title}</strong>
            <small data-pending={voicePending || undefined}>{detail}</small>
          </span>
          {noLyrics && (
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
        {trailing}
      </div>
      {sheet.current && (
        <DetailSheet
          title={title}
          subtitle={subtitle}
          onClose={() => void leave()}
        >
          {children}
        </DetailSheet>
      )}
      {dialog}
    </>
  );
}

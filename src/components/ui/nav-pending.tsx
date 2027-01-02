"use client";
import { useLinkStatus } from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LoadingRegion } from "@/components/loading-region";
import { SkeletonTapList } from "@/components/page-skeleton";

/** A change faster than this never swaps the content for a placeholder. */
const QUICK_MS = 150;

/**
 * Goes inside a Link that only changes the query: that kind of change has no
 * loading screen, so the page looked untouched until the answer came. While it
 * loads, the styles read this mark to select what was tapped and, with
 * `loading`, to put a placeholder where the old content was
 * (18-unified-tabs-titles-and-header.css).
 */
export function NavPending({ loading }: { loading?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <PendingMark loading={loading} />;
}

function PendingMark({ loading }: { loading?: string }) {
  const mark = useRef<HTMLSpanElement>(null);
  const [region, setRegion] = useState<Element | null>(null);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(
      () =>
        setRegion(
          mark.current?.closest("[data-nav-region]") ??
            mark.current?.closest(".main") ??
            null,
        ),
      QUICK_MS,
    );
    return () => clearTimeout(timer);
  }, [loading]);
  return (
    <>
      <span ref={mark} hidden data-nav-pending="" />
      {region &&
        createPortal(
          <div data-nav-skeleton="">
            <LoadingRegion label={loading}>
              <SkeletonTapList rows={4} />
            </LoadingRegion>
          </div>,
          region,
        )}
    </>
  );
}

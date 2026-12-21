"use client";
import type { ComponentProps } from "react";
import { readBandejaCountsNow } from "@/components/bandeja/count-badge";
import { TapRow } from "@/components/tap-row";
import { appPath } from "@/lib/app-path";

/**
 * A notice's row in «Leer»: opening an unread one marks just that notice read.
 * The write runs beside the navigation (never awaited by it) and the number on
 * «Bandeja» is read again when it lands; a failure changes nothing for the person.
 */
export function NoticeTapRow({
  noticeId,
  unread,
  ...row
}: { noticeId: string; unread: boolean } & Omit<
  ComponentProps<typeof TapRow>,
  "onOpen"
>) {
  const onOpen = unread
    ? () => {
        fetch(appPath("/api/bandeja/leido"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: noticeId }),
          credentials: "same-origin",
          keepalive: true,
        })
          .then(readBandejaCountsNow)
          .catch(() => undefined);
      }
    : undefined;
  return <TapRow {...row} onOpen={onOpen} />;
}

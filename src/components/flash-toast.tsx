"use client";

import { useEffect } from "react";
import { toast } from "sonner";

// A brief notice for flows that end in a redirect (the server cannot
// call `toast`). Pages render it only after the write succeeded; the id keeps
// a re-render from stacking the same notice. The hidden marker lets tests and
// checks tell that the page asked for it.
export function FlashToast({
  message,
  description,
  duration,
  tone = "success",
}: {
  message: string;
  description?: string;
  /** Shorter when the toast sits over the page's own title. */
  duration?: number;
  tone?: "success" | "error";
}) {
  useEffect(() => {
    toast[tone](message, {
      id: `flash-${message}`,
      description,
      ...(duration ? { duration } : {}),
    });
  }, [message, description, duration, tone]);
  return (
    <span hidden data-flash-toast={message} data-flash-detail={description} />
  );
}

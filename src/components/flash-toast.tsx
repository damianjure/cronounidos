"use client";

import { useEffect } from "react";
import { toast } from "sonner";

// A brief success notice for flows that end in a redirect (the server cannot
// call `toast`). Pages render it only after the write succeeded; the id keeps
// a re-render from stacking the same notice. The hidden marker lets tests and
// checks tell that the page asked for it.
export function FlashToast({
  message,
  description,
}: {
  message: string;
  description?: string;
}) {
  useEffect(() => {
    toast.success(message, { id: `flash-${message}`, description });
  }, [message, description]);
  return <span hidden data-flash-toast={message} />;
}

"use client";
import { useState, useTransition } from "react";
import type { FormResult } from "@/lib/ux-forms";

// A server-action form that keeps its fields when the action answers with a
// mistake. A native `action` makes React reset the form once it settles, which
// threw away what the person had typed (acta L1566); this submits by hand, so
// the fields stay as they were and the message shows above them. Success is a
// redirect from the action, which leaves the page as usual. While it works the
// fieldset is disabled, so a double tap cannot send twice.
export function ActionForm({
  action,
  className,
  children,
}: {
  action: (previous: FormResult, form: FormData) => Promise<FormResult>;
  className?: string;
  children: React.ReactNode;
}) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await action({ message: "" }, data);
          setMessage(result.message);
        });
      }}
    >
      {message && (
        <p className="form-message error" role="alert">
          {message}
        </p>
      )}
      {/* display: contents keeps the form's own layout around the fields. */}
      <fieldset disabled={pending} style={{ display: "contents" }}>
        {children}
      </fieldset>
    </form>
  );
}

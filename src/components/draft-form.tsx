"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { reconcileDraft, saveDraft, type DraftFields } from "@/lib/form-draft";

const OFFLINE_MESSAGE =
  "No se pudo enviar. Revisá tu conexión: lo escrito sigue acá.";

function fieldsOf(form: HTMLFormElement): DraftFields {
  const out: DraftFields = [];
  new FormData(form).forEach((value, name) => {
    if (typeof value === "string") out.push([name, value]);
  });
  return out;
}

function fill(form: HTMLFormElement, fields: DraftFields) {
  const used = new Map<string, number>();
  for (const el of Array.from(form.elements)) {
    if (
      !(
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
      ) ||
      !el.name
    )
      continue;
    if (
      el instanceof HTMLInputElement &&
      (el.type === "checkbox" || el.type === "radio")
    ) {
      el.checked = fields.some(([n, v]) => n === el.name && v === el.value);
      continue;
    }
    if (el instanceof HTMLInputElement && el.type === "hidden") continue;
    const matches = fields.filter(([n]) => n === el.name);
    const index = used.get(el.name) ?? 0;
    used.set(el.name, index + 1);
    if (matches[index]) el.value = matches[index][1];
  }
}

// A server-action form (the action redirects, `?error=` on a mistake) that keeps
// what was typed: the text is saved per user before sending, comes back after an
// error or a failed connection, and goes once the send works.
export function DraftForm({
  action,
  userId,
  name,
  className,
  children,
}: {
  action: (form: FormData) => Promise<void>;
  userId: string;
  name: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const params = useSearchParams();
  const hasError = params?.has("error") ?? false;
  useEffect(() => {
    if (pending || !ref.current) return;
    let store: Storage | null = null;
    try {
      store = sessionStorage;
    } catch {
      store = null;
    }
    const draft = reconcileDraft(store, userId, name, hasError);
    if (draft) fill(ref.current, draft);
    else if (!hasError && !message) ref.current.reset();
  }, [pending, hasError, userId, name, message]);
  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setMessage("");
    let store: Storage | null = null;
    try {
      store = sessionStorage;
    } catch {
      store = null;
    }
    saveDraft(store, userId, name, fieldsOf(form));
    startTransition(async () => {
      try {
        await action(new FormData(form));
      } catch (error) {
        if (isRedirectError(error)) throw error;
        setMessage(OFFLINE_MESSAGE);
      }
    });
  };
  return (
    <form ref={ref} className={className} onSubmit={onSubmit}>
      {message && (
        <p className="form-message error" role="alert">
          {message}
        </p>
      )}
      <fieldset disabled={pending} style={{ display: "contents" }}>
        {children}
      </fieldset>
    </form>
  );
}

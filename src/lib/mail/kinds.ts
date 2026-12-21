import type { MailHtmlInput } from "@/lib/notifications/mail-html";

// Mail kinds of the second outbox (`private.mail_outbox`), the ones with no
// meeting. A kind is one entry here plus one row in `private.mail_kinds` (its
// class), added by the migration that queues it. A kind that a person can
// switch off is also listed in `src/lib/mail-preferences.ts`; account and
// security mail never is. Nothing ships yet: each tanda adds its own.
//
// - account: account and security. Never muted, no «Elegir qué avisos recibir».
// - notice: a personal or urgent notice.
// - bulk: a summary sent to many people; stops first when the day's cap nears.
export type MailClass = "account" | "notice" | "bulk";

export type MailKind = {
  class: MailClass;
  /** Words the mail from the payload the database froze. Throws if it is bad. */
  render: (
    payload: unknown,
    origin: string,
  ) => {
    subject: string;
    text: string;
    page: Omit<MailHtmlInput, "origin" | "prefs">;
  };
};

export const MAIL_KINDS: Record<string, MailKind> = {};

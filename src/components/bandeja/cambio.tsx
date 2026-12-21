import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { decideSwapFromNotice } from "@/app/(interno)/avisos/actions";
import type { BandejaSwap } from "@/lib/bandeja-load";
import { noticeLink, noticeText } from "@/lib/notifications/model";

/**
 * A swap somebody proposed on a post this person staffs: approve or reject it
 * where the notice used to be answered. The database decides who may.
 */
export function SwapCard({ swap }: { swap: BandejaSwap }) {
  const { notice } = swap;
  const text = noticeText(notice);
  const titleId = `cambio-${notice.id}`;
  const link = noticeLink(notice.kind, notice.meeting_id, notice.assignment_id);
  return (
    <section className="panel notice-decide" aria-labelledby={titleId}>
      <h2 id={titleId}>{text.title}</h2>
      <p>{text.detail}</p>
      <form action={decideSwapFromNotice} className="editor-toolbar">
        <input type="hidden" name="noticeId" value={notice.id} />
        <SubmitButton
          name="decision"
          value="approve"
          aria-describedby={titleId}
        >
          Aprobar cambio
        </SubmitButton>
        <SubmitButton
          name="decision"
          value="reject"
          variant="outline"
          aria-describedby={titleId}
        >
          Rechazar
        </SubmitButton>
      </form>
      <div className="notice-links">
        <Link
          className="button-text touch-link"
          href={link?.href ?? `/cronograma/${notice.meeting_id}/personas`}
        >
          {link?.label ?? "Gestionar puestos"}
        </Link>
      </div>
    </section>
  );
}

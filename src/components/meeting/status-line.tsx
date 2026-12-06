"use client";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { StatusPill } from "@/components/status-pill";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import type { MeetingPending } from "@/lib/staffing/pending";

/**
 * One line under the title of Preparar that says whether the meeting is
 * covered, and a sheet with what is left and where to fix it. It is the
 * summary card of Personas, raised to the heading: the same count.
 */
export function StatusLine({ pending }: { pending: MeetingPending }) {
  const sheet = useDetailStack<true>();
  return (
    <>
      <button
        type="button"
        className="people-summary status-line"
        aria-haspopup="dialog"
        onClick={() => sheet.openRoot(true)}
      >
        <span>
          <strong>{pending.headline}</strong>
          <small>{pending.detail}</small>
        </span>
        {pending.ready ? (
          <StatusPill tone="ok" icon="check">
            Lista
          </StatusPill>
        ) : (
          pending.critical > 0 && (
            <StatusPill tone="bad" icon="alert">
              {pending.critical === 1
                ? "1 crítico"
                : `${pending.critical} críticos`}
            </StatusPill>
          )
        )}
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      {sheet.current &&
        createPortal(
          <DetailSheet title="Qué falta" onClose={() => sheet.close()}>
            <p className="muted">
              Los opcionales no cuentan. Con un crítico pendiente no hay verde.
            </p>
            {pending.open.length > 0 && (
              <>
                <h3>Por resolver · {pending.open.length}</h3>
                <ul className="member-list">
                  {pending.open.map((item) => (
                    <li key={item.id} className="status-item">
                      <span>
                        <strong>{item.title}</strong>
                        <small>{item.detail}</small>
                      </span>
                      <Link className="status-action" href={item.href}>
                        {item.action} ›
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {pending.resolved.length > 0 && (
              <>
                <h3>Ya resuelto · {pending.resolved.length}</h3>
                <ul className="member-list">
                  {pending.resolved.map((name) => (
                    <li key={name}>
                      <span aria-hidden="true">✓</span> {name} · cobertura
                      completa
                    </li>
                  ))}
                </ul>
              </>
            )}
          </DetailSheet>,
          document.body,
        )}
    </>
  );
}

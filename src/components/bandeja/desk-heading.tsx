"use client";
import { useWide } from "@/components/meeting/meeting-desk";

/** Title, tabs and «+»: on a computer they share the top bar's row. */
export function DeskHeading({
  action,
  children,
}: {
  action?: React.ReactNode;
  /** The tabs. */
  children: React.ReactNode;
}) {
  return useWide() ? (
    <div className="page-heading" data-desk-heading data-inbox-heading>
      <h1>Bandeja</h1>
      {children}
      {action}
    </div>
  ) : (
    <>
      <div className="page-heading">
        <div>
          <h1>Bandeja</h1>
        </div>
        {action}
      </div>
      {children}
    </>
  );
}

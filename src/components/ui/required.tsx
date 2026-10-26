import type { ReactNode } from "react";
// Visible asterisk for required fields. Screen readers get "required" from the
// control's own `required` attribute, so the mark itself is hidden from them.
export function RequiredMark() {
  return (
    <span className="required-mark" aria-hidden="true">
      {" *"}
    </span>
  );
}
// Label text plus the mark, kept in one element so grid labels (`.field`)
// do not push the asterisk onto its own row.
export function RequiredLabel({ children }: { children: ReactNode }) {
  return (
    <span className="field-label">
      {children}
      <RequiredMark />
    </span>
  );
}
// One line at the top of every form that has required fields.
export function RequiredLegend() {
  return (
    <p className="required-legend">
      Los campos marcados con <span className="required-mark">*</span> son
      obligatorios.
    </p>
  );
}

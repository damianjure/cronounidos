"use client";
import { useId, useState } from "react";
import type { RoleDescription } from "@/lib/area-roles";
import { RoleDescriptionView } from "./role-description";

/**
 * A select that names what the chosen role lets the person do. The
 * descriptions arrive already computed (describeRole) so this only picks which
 * one to show; the empty option shows nothing.
 */
export function RoleSelect({
  name,
  label,
  emptyLabel,
  emptyNote,
  defaultValue,
  options,
}: {
  name: string;
  label: string;
  emptyLabel: string;
  /** What choosing the empty option leaves as it is. */
  emptyNote?: string;
  defaultValue: string;
  options: { value: string; label: string; description: RoleDescription }[];
}) {
  const [value, setValue] = useState(defaultValue);
  const describedBy = useId();
  return (
    <>
      <label className="field">
        {label}
        <select
          name={name}
          value={value}
          aria-describedby={describedBy}
          onChange={(e) => setValue(e.target.value)}
        >
          <option value="">{emptyLabel}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <div id={describedBy} aria-live="polite">
        {value === "" && emptyNote && <p className="muted">{emptyNote}</p>}
        <RoleDescriptionView
          description={
            options.find((o) => o.value === value)?.description ?? null
          }
        />
      </div>
    </>
  );
}

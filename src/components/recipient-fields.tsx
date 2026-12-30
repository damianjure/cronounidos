"use client";
import { useEffect, useId, useRef, useState } from "react";
import { SubmitButton } from "@/components/submit-button";

type RecipientOption = {
  value: string;
  label: string;
  /** Why it cannot be sent there; choosing it turns the button off. */
  blocked?: string | null;
};

/**
 * Who a form is for, and its button. Choosing somebody who would not receive it
 * says so under the list and turns the button off. `children` are the fields
 * that go between the two.
 */
export function RecipientFields({
  name,
  label,
  placeholder,
  options,
  submit,
  className,
  children,
}: {
  name: string;
  label: string;
  placeholder: string;
  options: RecipientOption[];
  submit: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLSelectElement>(null);
  const [value, setValue] = useState("");
  const alertId = useId();
  // A saved draft and a form reset change the select without a change event.
  useEffect(() => {
    const form = ref.current?.form;
    let timer: ReturnType<typeof setTimeout>;
    const sync = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setValue(ref.current?.value ?? ""));
    };
    sync();
    form?.addEventListener("reset", sync);
    return () => {
      clearTimeout(timer);
      form?.removeEventListener("reset", sync);
    };
  }, []);
  const blocked = options.find((o) => o.value === value)?.blocked;
  return (
    <>
      <label className={className}>
        {label}
        <select
          ref={ref}
          name={name}
          required
          defaultValue=""
          aria-describedby={blocked ? alertId : undefined}
          onChange={(e) => setValue(e.target.value)}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {blocked && (
        <p id={alertId} className="form-message error" role="alert">
          {blocked}
        </p>
      )}
      {children}
      <SubmitButton disabled={!!blocked}>{submit}</SubmitButton>
    </>
  );
}

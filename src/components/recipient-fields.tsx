"use client";
import { useEffect, useId, useRef, useState } from "react";
import { SubmitButton } from "@/components/submit-button";

type RecipientOption = {
  value: string;
  label: string;
  /** Why it cannot be sent there; choosing it turns the button off. */
  blocked?: string | null;
};
/** Cannot be sent there only while `dependsOn` has one of these values. */
export type RecipientGap = { values: string[]; label: string; text: string };

/**
 * Who a form is for, and its button. Choosing somebody who would not receive it
 * says so under the list and turns the button off. `children` are the fields
 * that go between the two. `dependsOn` names another select of the form whose
 * value decides who can receive it: `gaps`, by option value. They may arrive
 * after the form, which never waits for them.
 */
export function RecipientFields({
  name,
  label,
  placeholder,
  options,
  submit,
  dependsOn,
  gaps,
  className,
  children,
}: {
  name: string;
  label: string;
  placeholder: string;
  options: RecipientOption[];
  submit: string;
  dependsOn?: string;
  gaps?: Promise<Record<string, RecipientGap>>;
  className?: string;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLSelectElement>(null);
  const [value, setValue] = useState("");
  const [other, setOther] = useState("");
  const [known, setKnown] = useState<Record<string, RecipientGap>>({});
  const alertId = useId();
  // A saved draft and a form reset change the select without a change event.
  useEffect(() => {
    const form = ref.current?.form;
    let timer: ReturnType<typeof setTimeout>;
    const readOther = () => {
      const field =
        dependsOn && ref.current?.form?.elements.namedItem(dependsOn);
      if (field) setOther((field as HTMLSelectElement).value);
    };
    const sync = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setValue(ref.current?.value ?? "");
        readOther();
      });
    };
    sync();
    form?.addEventListener("reset", sync);
    form?.addEventListener("change", readOther);
    return () => {
      clearTimeout(timer);
      form?.removeEventListener("reset", sync);
      form?.removeEventListener("change", readOther);
    };
  }, [dependsOn]);
  useEffect(() => {
    let live = true;
    void gaps?.then((found) => live && setKnown(found));
    return () => {
      live = false;
    };
  }, [gaps]);
  const gapOf = (o: RecipientOption) =>
    !o.blocked && known[o.value]?.values.includes(other)
      ? known[o.value]
      : undefined;
  const chosen = options.find((o) => o.value === value);
  const blocked = chosen && (chosen.blocked || gapOf(chosen)?.text);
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
              {gapOf(o) ? `${o.label} · ${gapOf(o)?.label}` : o.label}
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

import { headers } from "next/headers";

/**
 * True when a form of the meeting should land back on the unified «Personas»
 * screen. The forms drawn there say so with `back=personas`; the shared editor
 * components (team responsibles, team fields) cannot, so the page they were
 * submitted from decides. Only the same-origin path of that page is compared,
 * and the destination is always built from the validated meeting id.
 */
export async function returnsToPersonas(
  form: FormData,
  meetingId: string,
): Promise<boolean> {
  if (form.get("back") === "personas") return true;
  try {
    const referer = (await headers()).get("referer");
    return (
      !!referer &&
      new URL(referer).pathname === `/cronograma/${meetingId}/personas`
    );
  } catch {
    // Outside a request there is no page to come back to.
    return false;
  }
}

/** The page a staffing form returns to: Personas when asked, else Puestos. */
export async function staffingPage(form: FormData, meetingId: string) {
  return (await returnsToPersonas(form, meetingId))
    ? `/cronograma/${meetingId}/personas`
    : `/cronograma/${meetingId}/puestos`;
}

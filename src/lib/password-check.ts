import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pwnedCount } from "./password-breach";
import { PASSWORD_MESSAGES, validateNewPassword } from "./password-policy";
import type { FormResult } from "./ux-forms";

const reject = (
  field: "password" | "passwordConfirm",
  message: string,
): FormResult => ({
  message: "Revisá los campos indicados.",
  fieldErrors: { [field]: message },
});

// One rule for every place a password is chosen (sign-up, reset, change): the
// local policy first, then the leak lookup, which never blocks when the service
// is unreachable. Returns the field error to show, or null when it is fine.
export async function checkNewPassword(input: {
  password: string;
  confirm: string;
  email?: string;
  name?: string;
}): Promise<FormResult | null> {
  const problem = validateNewPassword(input);
  if (problem) return reject(problem.field, PASSWORD_MESSAGES[problem.issue]);
  const leaked = await pwnedCount(input.password);
  if (leaked === null) console.warn("auth.pwned_unavailable");
  if (leaked)
    return reject(
      "password",
      "Esa contraseña apareció en filtraciones de datos. Elegí otra.",
    );
  return null;
}

// Signs out everything else that had this account open and keeps this session.
// The password already changed, so a failure here must not undo or block it.
export async function closeOtherSessions(client: SupabaseClient) {
  try {
    const { error } = await client.auth.signOut({ scope: "others" });
    if (error) console.warn("auth.signout_others_failed");
  } catch {
    console.warn("auth.signout_others_failed");
  }
}

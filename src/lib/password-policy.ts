// Password rules for creating or changing a password. Pure: no network.
// Following NIST SP 800-63B (to be checked against the original text): length
// and a blocklist, no composition rules (no "one capital and a symbol"), and
// every character allowed, spaces and accents included. Existing accounts are
// never re-validated at sign-in.
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

// Bases people reach for, in Spanish and English, plus this app's own names.
// A password is "common" when, after dropping digits and punctuation from its
// ends, what is left is one of these (so "Password2026!" and "contraseña123"
// are rejected, "contraseña de mi abuela" is not).
const COMMON_BASES = new Set([
  "password",
  "passw0rd",
  "contrasena",
  "contraseña",
  "clave",
  "qwerty",
  "qwertyuiop",
  "asdfghjkl",
  "zxcvbnm",
  "abcdefghij",
  "abcdefghijk",
  "admin",
  "administrador",
  "administrator",
  "welcome",
  "bienvenido",
  "bienvenida",
  "letmein",
  "iloveyou",
  "tequiero",
  "teamo",
  "football",
  "futbol",
  "argentina",
  "boca",
  "riverplate",
  "dios",
  "jesus",
  "cristo",
  "jesucristo",
  "iglesia",
  "gloria",
  "aleluya",
  "amen",
  "crono",
  "cronous",
  "cronounidos",
  "unidos",
  "unidosdigital",
]);

const SEQUENCES = [
  "01234567890123456789",
  "09876543210987654321",
  "abcdefghijklmnopqrstuvwxyz",
  "qwertyuiopasdfghjklzxcvbnm",
  "1q2w3e4r5t6y7u8i9o0p",
];

export type PasswordIssue = "length" | "mismatch" | "common" | "context";

export const PASSWORD_MESSAGES: Record<PasswordIssue, string> = {
  length: `Usá entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`,
  mismatch: "Las dos contraseñas tienen que ser iguales.",
  common:
    "Esa contraseña es muy común y fácil de adivinar. Probá con una frase larga que solo vos recuerdes.",
  context:
    "No uses tu nombre, tu correo ni el nombre de la aplicación dentro de la contraseña.",
};

const fold = (value: string) =>
  value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Digits and punctuation at either end are dropped before comparing.
const trimEnds = (value: string) =>
  value.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");

function isCommon(password: string) {
  const folded = fold(password);
  if (new Set(folded).size <= 2) return true; // "aaaaaaaaaa", "ababababab"
  if (SEQUENCES.some((s) => s.includes(folded))) return true;
  return (
    COMMON_BASES.has(trimEnds(password.toLowerCase())) ||
    COMMON_BASES.has(trimEnds(folded))
  );
}

// A name or email part is only a problem when it makes up most of the
// password ("MariaGomez-1980"), not when a long phrase happens to contain it
// ("la casa de Juana en el campo"). Parts shorter than 5 letters are ignored so
// short names do not reject ordinary words.
function mentionsContext(password: string, email?: string, name?: string) {
  const core = fold(password).replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
  const tokens = new Set(
    [
      ...fold(email?.split("@")[0] ?? "").split(/[^a-z0-9]+/),
      ...fold(name ?? "").split(/[^a-z0-9]+/),
    ].filter((t) => t.length >= 5),
  );
  const found = [...tokens].filter((t) => core.includes(t));
  const covered = found.reduce((sum, t) => sum + t.length, 0);
  return found.length > 0 && covered * 2 >= core.length;
}

// First problem found, or null. The password is never trimmed or normalised
// for storage: only the comparison above folds case and accents.
export function validateNewPassword(input: {
  password: string;
  confirm?: string;
  email?: string;
  name?: string;
}): { field: "password" | "passwordConfirm"; issue: PasswordIssue } | null {
  const length = [...input.password].length;
  if (length < PASSWORD_MIN || length > PASSWORD_MAX)
    return { field: "password", issue: "length" };
  if (input.confirm !== undefined && input.confirm !== input.password)
    return { field: "passwordConfirm", issue: "mismatch" };
  if (isCommon(input.password)) return { field: "password", issue: "common" };
  if (mentionsContext(input.password, input.email, input.name))
    return { field: "password", issue: "context" };
  return null;
}

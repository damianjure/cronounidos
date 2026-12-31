// Profile photo helpers. Pure and shared by the server action and the tests.
export const AVATAR_BUCKET = "avatars";
export const AVATAR_MAX_BYTES = 1_048_576;
const AVATAR_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
export type AvatarType = keyof typeof AVATAR_TYPES;

// The declared Content-Type is not trusted: the bytes decide.
export function sniffImage(bytes: Uint8Array): AvatarType | null {
  const at = (i: number) => bytes[i];
  if (bytes.length >= 3 && at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff)
    return "image/jpeg";
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every(
      (b, i) => at(i) === b,
    )
  )
    return "image/png";
  const ascii = (from: number, text: string) =>
    [...text].every((c, i) => at(from + i) === c.charCodeAt(0));
  if (bytes.length >= 12 && ascii(0, "RIFF") && ascii(8, "WEBP"))
    return "image/webp";
  return null;
}

export const avatarPath = (userId: string, type: AvatarType) =>
  `${userId}/avatar.${AVATAR_TYPES[type]}`;

// Only a picture that Google itself supplied is ever fetched. An email account
// can put anything in its own sign-up metadata, so it never qualifies, and the
// host must be Google's image host (no redirects are followed by the caller).
export function googlePictureUrl(user: {
  app_metadata?: { provider?: string } | null;
  user_metadata?: { avatar_url?: unknown; picture?: unknown } | null;
}): string | null {
  if (user.app_metadata?.provider !== "google") return null;
  const raw = user.user_metadata?.avatar_url ?? user.user_metadata?.picture;
  if (typeof raw !== "string") return null;
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !/^lh\d\.googleusercontent\.com$/.test(url.hostname)
    )
      return null;
    // Google sizes the image in the path suffix (=s96-c); ask for a sharper one.
    url.pathname = url.pathname.replace(/=s\d+(-c)?$/, "=s256-c");
    return url.href;
  } catch {
    return null;
  }
}

export function initials(first: string, last: string, fallback = "") {
  const letters = [first, last]
    .map((part) => part.trim()[0])
    .filter(Boolean)
    .join("");
  if (letters) return letters.toUpperCase();
  // Only a display name: first letter of its first and last word, without what
  // a list adds after it («(vos)»).
  const words = fallback.split(/\s+/).filter((w) => w && !w.startsWith("("));
  const pair = words.length > 1 ? [words[0], words.at(-1) ?? ""] : words;
  return pair
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

// One of six soft tones per person, always the same for the same initials
// (tokens --avatar-N-*). A vacant place («··») or no letters stays neutral.
export function avatarTone(initials: string): number | undefined {
  const letters = initials.normalize("NFD").replace(/[^\p{L}]/gu, "");
  if (!letters) return undefined;
  let hash = 0;
  for (const ch of letters.toUpperCase())
    hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return hash % 6;
}

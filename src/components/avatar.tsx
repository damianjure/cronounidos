import { avatarTone } from "@/lib/avatar";

// Round photo, or the person's initials when there is none (or it failed to load).
// Signed links are short-lived and private, so a plain <img> is used.
export function Avatar({
  url,
  initials,
  size = "md",
  cssInitials = false,
  tone,
}: {
  url?: string | null;
  initials: string;
  size?: "sm" | "md" | "lg";
  /** Draw the initials with CSS so they are not text inside a labelled control. */
  cssInitials?: boolean;
  /** Their team's (`TeamAvatar`); without one they are neutral. */
  tone?: number | "none";
}) {
  return (
    <span
      className={`avatar avatar-${size}${url ? " avatar-photo" : ""}`}
      aria-hidden="true"
      data-tone={avatarTone(initials)}
      data-team={tone}
      data-initials={cssInitials && !url ? initials : undefined}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- private signed URL, not optimizable.
        <img src={url} alt="" referrerPolicy="no-referrer" />
      ) : cssInitials ? null : (
        initials
      )}
    </span>
  );
}

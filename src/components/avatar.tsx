// Round photo, or the person's initials when there is none (or it failed to load).
// Signed links are short-lived and private, so a plain <img> is used.
export function Avatar({
  url,
  initials,
  size = "md",
}: {
  url?: string | null;
  initials: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span className={`avatar avatar-${size}`} aria-hidden="true">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- private signed URL, not optimizable.
        <img src={url} alt="" referrerPolicy="no-referrer" />
      ) : (
        initials
      )}
    </span>
  );
}

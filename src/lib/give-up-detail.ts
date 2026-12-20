type Post = { key: string; label: string; status: string };

const list = (labels: string[]) =>
  labels.length > 1
    ? `${labels.slice(0, -1).join(", ")} y ${labels.at(-1)}`
    : labels[0];

/**
 * What «Ya no puedo» lets go (the rows its answer covers) and what stays
 * confirmed in the same meeting, so nobody is surprised afterwards.
 */
export function giveUpDetail(posts: Post[] | undefined, covered: string[]) {
  const named = (posts ?? []).filter((post) => post.label);
  const left = named.filter((post) => covered.includes(post.key));
  if (!left.length) return undefined;
  const kept = named.filter(
    (post) => !covered.includes(post.key) && post.status === "confirmed",
  );
  const leaving = `Dejás: ${list(left.map((post) => post.label))}.`;
  return kept.length
    ? `${leaving} Sigue confirmado: ${list(kept.map((post) => post.label))}.`
    : leaving;
}

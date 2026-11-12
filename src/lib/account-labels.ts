const key = (name: string | null | undefined) =>
  (name ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

// Which visible names are shared by more than one account. Where it is true,
// the screen adds the e-mail next to the name so the two can be told apart
// (acta L2305).
export function nameCollisions(accounts: { name?: string | null }[]) {
  const counts = new Map<string, number>();
  for (const account of accounts) {
    const k = key(account.name);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return (name: string | null | undefined) => {
    const k = key(name);
    return k !== "" && (counts.get(k) ?? 0) > 1;
  };
}

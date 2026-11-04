// Reads src/app/tokens.css into named groups for the design-system page, so
// the catalog never needs a second hand-kept list of tokens.
export type TokenGroup = {
  title: string;
  tokens: { name: string; light: string; dark: string | null }[];
};

const block = (css: string, opener: string) => {
  const start = css.indexOf(opener);
  return start < 0 ? "" : css.slice(start, css.indexOf("\n}", start));
};

export function tokenGroups(css: string): TokenGroup[] {
  const dark = new Map(
    [...block(css, ".dark {").matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(
      (m) => [m[1], m[2].trim()] as const,
    ),
  );
  const groups: TokenGroup[] = [];
  let current: TokenGroup = { title: "Base", tokens: [] };
  for (const line of block(css, ":root,").split("\n")) {
    const comment = line.match(/^\s*\/\*\s*(.+?)\s*\*\/\s*$/);
    if (comment) {
      if (current.tokens.length) groups.push(current);
      current = { title: comment[1].replace(/[.:]$/, ""), tokens: [] };
      continue;
    }
    const decl = line.match(/^\s*(--[\w-]+):\s*([^;]+);/);
    if (decl)
      current.tokens.push({
        name: decl[1],
        light: decl[2].trim(),
        dark: dark.get(decl[1]) ?? null,
      });
  }
  if (current.tokens.length) groups.push(current);
  return groups;
}

// Spacing, radius and type tokens are lengths; everything else is a color.
export const isLength = (value: string) =>
  /^-?[\d.]+(px|rem|em|%)$/.test(value);

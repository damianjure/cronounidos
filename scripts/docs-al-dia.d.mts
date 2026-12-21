export function staleLines(
  text: string,
  merged: Set<string>,
): { line: number; branch: string }[];

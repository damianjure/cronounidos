import { readFileSync } from "node:fs";
import postcss from "postcss";
import { readAppCss } from "./app-css";

const root = postcss.parse(readAppCss());

/**
 * Last value of `prop` for a rule whose selector list contains `selector`,
 * either at the top level (`media` omitted) or inside an @media whose params
 * match `media`. Mirrors the cascade closely enough for presentation checks.
 */
export function cssValue(
  selector: string,
  prop: string,
  media?: RegExp,
): string | undefined {
  let found: string | undefined;
  root.walkRules((rule) => {
    const parent = rule.parent;
    const inMedia =
      parent?.type === "atrule" && (parent as postcss.AtRule).name === "media";
    if (
      media
        ? !(inMedia && media.test((parent as postcss.AtRule).params))
        : parent?.type !== "root"
    )
      return;
    if (!rule.selectors.map((s) => s.trim()).includes(selector)) return;
    rule.walkDecls(prop, (d) => {
      found = d.value;
    });
  });
  return found;
}

const designTokens = new Map<string, string>();
postcss.parse(readFileSync("src/app/tokens.css", "utf8")).walkRules((rule) => {
  if (!rule.selectors.includes(":root")) return;
  rule.walkDecls(/^--/, (decl) => {
    designTokens.set(decl.prop, decl.value);
  });
});

/** Resolve shared tokens while leaving local CSS variables and calculations intact. */
export function resolveDesignTokens(
  value: string,
  seen = new Set<string>(),
): string {
  return value.replace(/var\((--[\w-]+)\)/g, (reference, name: string) => {
    const raw = designTokens.get(name);
    if (raw === undefined) return reference;
    if (seen.has(name)) throw new Error(`Alias circular: ${name}`);
    return resolveDesignTokens(raw, new Set([...seen, name]));
  });
}

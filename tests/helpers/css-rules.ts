import { readFileSync } from "node:fs";
import postcss from "postcss";

const root = postcss.parse(readFileSync("src/app/globals.css", "utf8"));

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

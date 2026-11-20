import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const TEMPLATES_DIR = join(process.cwd(), "supabase", "templates");

// Variables GoTrue provides to auth email templates.
const ALLOWED_VARIABLE =
  /^\.(Email|RedirectTo|TokenHash|SiteURL|ConfirmationURL|Token|NewEmail|Data\.[A-Za-z_]\w*)$/;

const files = readdirSync(TEMPLATES_DIR).filter((name) =>
  name.endsWith(".html"),
);

function actionsOf(source: string): string[] {
  return [...source.matchAll(/\{\{-?\s*([\s\S]*?)\s*-?\}\}/g)].map((m) => m[1]);
}

describe("supabase email templates (GoTrue Go templates)", () => {
  it("finds the template files", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  describe.each(files)("%s", (file) => {
    const source = readFileSync(join(TEMPLATES_DIR, file), "utf8");

    it("has no template delimiters inside HTML comments", () => {
      const comments = [...source.matchAll(/<!--[\s\S]*?-->/g)].map(
        (m) => m[0],
      );
      for (const comment of comments) {
        expect(comment).not.toMatch(/\{\{|\}\}/);
      }
    });

    it("has balanced if/with/range ... end actions", () => {
      let depth = 0;
      for (const action of actionsOf(source)) {
        if (/^(if|with|range)\b/.test(action)) depth += 1;
        else if (action === "end") depth -= 1;
        else if (/^else\b/.test(action)) {
          expect(depth).toBeGreaterThan(0);
        }
        expect(depth).toBeGreaterThanOrEqual(0);
      }
      expect(depth).toBe(0);
    });

    it("only uses variables that GoTrue provides", () => {
      for (const action of actionsOf(source)) {
        if (action === "end" || action === "else") continue;
        const expression = action.replace(/^(if|with|range|else if)\s+/, "");
        expect(expression, `action "${action}"`).toMatch(ALLOWED_VARIABLE);
      }
    });
  });
});

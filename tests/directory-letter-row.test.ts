import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

const css = readAppCss();

it("on wide screens the letter heading spans the whole row instead of taking the name's column", () => {
  const wide = css.slice(css.indexOf("@container (min-width: 660px)"));
  const block = wide.slice(0, wide.indexOf("\n}\n"));
  expect(block).toMatch(
    /\.directory-letter\s*\{\s*grid-column:\s*1\s*\/\s*-1;/,
  );
  // Name and contact only: the arrow lives inside the name's link.
  expect(block).toMatch(
    /\.directory-person\s*\{\s*grid-template-columns:\s*minmax\(220px, 1fr\) minmax\(150px, 1fr\);/,
  );
});

it("on wide screens the contact is one gray line on the right", () => {
  const wide = css.slice(css.indexOf("@container (min-width: 660px)"));
  const block = wide.slice(0, wide.indexOf("\n}\n"));
  expect(block).toMatch(
    /\.directory-contact\s*\{[^}]*text-align:\s*right;[^}]*white-space:\s*nowrap;/,
  );
  const page = readFileSync("src/app/(interno)/personas/page.tsx", "utf8");
  expect(page).toContain('className="directory-contact"');
  expect(page).not.toContain("Teléfono: {contact.phone");
});

it("on desktop the avatar shrinks so a person row measures about 56 px", () => {
  expect(css).toMatch(
    /@media \(min-width: 1024px\) and \(hover: hover\) and \(pointer: fine\) \{\s*\.shell:not\(\[data-preview="mobile"\]\) \.directory-person \.avatar \{\s*width: 40px;\s*height: 40px;/,
  );
});

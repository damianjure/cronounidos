import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { Avatar } from "@/components/avatar";

// WCAG 2.5.3 (cierre V2): en el menú de cuenta las iniciales se dibujan con
// CSS, así no son texto visible fuera del nombre accesible del control.
it("cssInitials deja las iniciales en data-initials y no como texto", () => {
  const html = renderToStaticMarkup(
    h(Avatar, { url: null, initials: "NC", size: "sm", cssInitials: true }),
  );
  expect(html).toContain('data-initials="NC"');
  expect(html.replace(/<[^>]+>/g, "")).toBe("");
});
it("sin cssInitials las iniciales siguen siendo texto", () => {
  const html = renderToStaticMarkup(h(Avatar, { url: null, initials: "NC" }));
  expect(html.replace(/<[^>]+>/g, "")).toBe("NC");
  expect(html).not.toContain("data-initials");
});

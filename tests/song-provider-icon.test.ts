import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { SongProviderIcon } from "@/components/song-provider-icon";

// El ícono es decorativo: el texto del enlace sigue siendo el nombre accesible.
it("the icon is decorative and names its provider only in data", () => {
  const html = renderToStaticMarkup(
    h(SongProviderIcon, { provider: "Spotify" }),
  );
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain('data-provider="Spotify"');
  expect(html).not.toContain("<title");
});

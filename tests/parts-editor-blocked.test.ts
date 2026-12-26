// S14 (26/12/2026): each «Persona» select of the parts keeps only its own
// blocked choice.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PartsEditor } from "@/components/editor/parts-editor";

it("offers a blocked person only in the part where they are chosen", () => {
  const part = (clientKey: string, personId: string | null) => ({
    clientKey,
    title: clientKey,
    durationSeconds: 60,
    personId,
    note: "",
    areaNotes: {},
  });
  const out = renderToStaticMarkup(
    h(PartsEditor, {
      block: { parts: [part("uno", "beto"), part("dos", null)] },
      teams: [],
      people: [
        { id: "ana", name: "Ana Ficticia" },
        { id: "beto", name: "Beto Ficticio", blocked: true },
      ],
      busy: false,
      onChange: () => {},
    } as never),
  );
  const selects = [...out.matchAll(/<select.*?<\/select>/g)].map((x) => x[0]);
  expect(selects).toHaveLength(2);
  expect(selects[0]).toContain("Beto Ficticio");
  expect(selects[1]).not.toContain("Beto Ficticio");
  expect(selects[1]).toContain("Ana Ficticia");
});

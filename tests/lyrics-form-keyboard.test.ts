import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// F5-16: with the keyboard open «Guardar letra» stayed under it. Focusing the
// textarea scrolls the form (button included) into view once the keyboard is up.
const dir = "src/components/songs";
const form = readFileSync(`${dir}/lyrics-form.tsx`, "utf8");
// 7.1: la biblioteca es la pestaña Canciones de «Recursos».
const page = readFileSync("src/components/songs/songs-library.tsx", "utf8");

it("the lyrics form is a client component that scrolls itself on focus", () => {
  expect(form).toMatch(/^"use client";/);
  expect(form).toMatch(/<textarea[\s\S]*?onFocus=/);
  expect(form).toMatch(/scrollIntoView\(\{[^}]*block: "end"[^}]*\}\)/);
});

it("waits for the keyboard before scrolling", () => {
  expect(form).toMatch(
    /setTimeout\([\s\S]*?scrollIntoView[\s\S]*?,\s*KEYBOARD_MS,?\s*\)/,
  );
});

it("the songs page uses that form for both loading and editing", () => {
  expect(page).toMatch(
    /import \{ LyricsForm \} from "@\/components\/songs\/lyrics-form"/,
  );
  expect(page).not.toMatch(/function LyricsForm/);
  // Una sola definición sirve para cargar y para editar.
  expect(page.match(/<LyricsForm/g)).toHaveLength(1);
  expect(page.match(/lyricsForm\(/g)).toHaveLength(2);
});

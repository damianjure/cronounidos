import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { config } from "../src/proxy";
import nextConfig from "../next.config";

const html = readFileSync("public/conoce.html", "utf8");

it("opens at /conoce, without the app nor a session", async () => {
  expect(await nextConfig.rewrites?.()).toEqual([
    { source: "/conoce", destination: "/conoce.html" },
  ]);
  const checked = new RegExp(`^${config.matcher[0]}$`);
  for (const path of ["/conoce", "/conoce/tarjeta.png"])
    expect(checked.test(path), path).toBe(false);
  expect(checked.test("/inicio")).toBe(true);
});

it("has every screen it names and asks nothing outside", () => {
  const screens = [
    ...html.matchAll(/"((?:int|resp|coord|admin|viv|set|dias)-[\w-]+)"/g),
  ];
  expect(screens.length).toBeGreaterThan(12);
  for (const [, name] of screens)
    expect(existsSync(`public/conoce/img/${name}.jpg`), name).toBe(true);
  const files = [...html.matchAll(/(?:url\(|src=")(conoce\/[\w.-]+)[")]/g)];
  expect(files).toHaveLength(3);
  for (const [, file] of files)
    expect(existsSync(`public/${file}`), file).toBe(true);
  // Only the picture for the chats is a whole address.
  expect(html.match(/https?:\/\/[^"' )]+/g)).toEqual([
    "https://unidos.digital/crono/conoce/tarjeta.png",
  ]);
});

it("each origin has its own way out", () => {
  expect(html).toContain('asked.has("invitacion") ? { to:"unirse"');
  expect(html).toContain('asked.has("app") ? { to:"mas"');
  expect(html).toContain("volvé al correo y tocá «Aceptar invitación»");
  // The owner asked for it to stay out (30/12/2026).
  expect(html).not.toMatch(/pastor/i);
});

it("cuts a screen only between its header and what it highlights", () => {
  const screens = [
    ...html.matchAll(
      /"([\w-]+)",\[\d+,(\d+),\d+,(\d+)\],\[([\d,]+)\](?:,(\d+))?\]/g,
    ),
  ];
  expect(screens.length).toBeGreaterThan(12);
  for (const [, name, top, height, list, head = "62"] of screens) {
    const cuts = list.split(",").map(Number);
    expect(cuts, name).toEqual([...cuts].sort((a, b) => a - b));
    expect(cuts[0], name).toBeGreaterThan(Number(head));
    expect(cuts.at(-1), name).toBeLessThan(Number(top));
    expect(Number(top) + Number(height), name).toBeLessThan(800);
  }
});

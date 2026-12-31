import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import postcss from "postcss";
import { beforeEach, expect, it, vi } from "vitest";

const at = vi.hoisted(() => ({ path: "/ingresar" }));
const sending = vi.hoisted(() => ({ pending: false, google: false }));
vi.mock("react", async (load) => ({
  ...(await load<typeof import("react")>()),
  // The only action state on these screens is Google's.
  useActionState: (action: unknown, initial: unknown) => [
    initial,
    action,
    sending.google,
  ],
}));
vi.mock("next/navigation", () => ({ usePathname: () => at.path }));
vi.mock("@/components/use-nav-context", () => ({
  useNavContext: () => ({ access: "anonymous", context: null }),
}));
vi.mock("@/app/auth/actions", () => ({
  authAction: vi.fn(),
  googleSignIn: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/components/action-form", () => ({
  useHandSubmit: () => ({
    state: { message: "" },
    pending: sending.pending,
    onSubmit: vi.fn(),
  }),
}));
import { AuthForm } from "@/components/auth-form";
import { LoginField } from "@/components/login-field";
import { Shell } from "@/components/shell";
import { readAppCss } from "./helpers/app-css";

const field = (email = "", entering = false) =>
  renderToStaticMarkup(h(LoginField, { email, entering }));
const slot = (html: string) =>
  html.match(/class="login-you"[^>]*>(?:<[^>]+>)*([^<]*)</)?.[1];
const form = (mode: "login" | "signup" | "recover", googleEnabled = true) =>
  renderToStaticMarkup(h(AuthForm, { mode, googleEnabled }));
const primaries = (html: string) => html.match(/button-primary/g)?.length ?? 0;

beforeEach(() => {
  at.path = "/ingresar";
  sending.pending = false;
  sending.google = false;
});

// «Tu lugar» (owner, 28/12/2026): a sample meeting with one place left.
it("the field shows eight confirmed people and the place for you", () => {
  const html = field();
  expect(html).toContain("Hay un lugar para vos.");
  expect(html.match(/class="avatar /g)).toHaveLength(8);
  expect(slot(html)).toBe("Vos");
  expect(html).toContain('data-state="open"');
});

// Mixed colours, one per face (owner, 30/12/2026; replaces one per activity).
it("gives each face its own team color; the dot takes its first face's; your place has none", () => {
  const blocks = field()
    .split('class="login-block"')
    .slice(1)
    .map((block) =>
      [...block.matchAll(/data-team="([^"]*)"/g)].map((match) => match[1]),
    );
  // The dot, then one face per person.
  expect(blocks.map((tones) => tones.length)).toEqual([2, 5, 2, 3]);
  for (const [dot, first] of blocks) expect(dot).toBe(first);
  expect(new Set(blocks.flatMap(([, ...faces]) => faces)).size).toBe(8);
  expect(field().match(/class="login-you"[^>]*>/)?.[0]).not.toContain(
    "data-team",
  );
});

it("the band wears the night colors of the dark cards, none of its own", () => {
  const own: string[] = [];
  const sharedWith: string[] = [];
  postcss
    .parse(readFileSync("src/app/tokens.css", "utf8"))
    .walkRules((rule) => {
      if (!rule.selectors.includes(".login-field")) return;
      if (rule.selectors.length > 1) sharedWith.push(...rule.selectors);
      else
        rule.walkDecls((decl) => void own.push(`${decl.prop} ${decl.value}`));
    });
  expect(sharedWith).toContain(".dark");
  expect(sharedWith).toContain(".ink-card");
  expect(sharedWith).not.toContain(":root");
  expect(own).toEqual(["--emphasis-bg var(--ink-surface)"]);
});

it("typing the email puts its first letter in the place", () => {
  expect(slot(field("  dora@example.test"))).toBe("D");
  expect(field("d")).toContain('data-state="typed"');
  // Erasing it leaves the place open again.
  expect(slot(field("   "))).toBe("Vos");
});

it("the team is complete only while entering: a rejected password reopens it", () => {
  expect(field("d", true)).toContain('data-state="complete"');
  expect(field("d", false)).toContain('data-state="typed"');
  sending.pending = true;
  expect(form("login")).toContain('data-state="complete"');
  sending.pending = false;
  expect(form("login")).toContain('data-state="open"');
});

it("opening Google completes the team too, and coming back reopens it", () => {
  sending.google = true;
  const html = form("login");
  expect(html).toContain('data-state="complete"');
  expect(html).toContain("Abriendo Google…");
  sending.google = false;
  expect(form("login")).toContain('data-state="open"');
});

it("the sample meeting is hidden from screen readers, the greeting is not", () => {
  const html = field();
  const art = html.indexOf('aria-hidden="true"');
  expect(html.indexOf("Hay un lugar para vos.")).toBeLessThan(art);
  expect(html.indexOf("Alabanza")).toBeGreaterThan(art);
});

it("only the login carries the field; it keeps one title and one filled button", () => {
  const login = form("login");
  expect(login).toContain("login-field");
  expect(login.match(/<h1/g)).toHaveLength(1);
  expect(primaries(login)).toBe(1);
  expect(login).toMatch(/button-outline"[^>]*>Ingresar</);
  // Without Google the email is the only way in, so its button leads.
  expect(form("login", false)).toMatch(/button-primary"[^>]*>Ingresar</);
  for (const mode of ["signup", "recover"] as const)
    expect(form(mode)).not.toContain("login-field");
});

it("says in one line what Google shares", () => {
  const login = form("login");
  expect(login).toContain("Google solo nos da tu nombre, correo y foto.");
  expect(login).not.toContain("Un toque.");
});

it("only /ingresar uses the full-screen account shell", () => {
  const shell = () => renderToStaticMarkup(h(Shell, null, "Contenido"));
  expect(shell()).toContain('class="shell auth-shell login-shell"');
  for (const path of ["/registro", "/recuperar", "/salida"]) {
    at.path = path;
    expect(shell()).toContain('class="shell auth-shell"');
  }
});

// A face that fades in shows its initials with too little contrast on the way.
it("the faces land at full opacity from their first moving frame", () => {
  const frames: string[] = [];
  postcss.parse(readAppCss()).walkAtRules("keyframes", (rule) => {
    if (rule.params !== "login-land") return;
    rule.walkDecls("opacity", (decl) => {
      frames.push(`${(decl.parent as postcss.Rule).selector} ${decl.value}`);
    });
  });
  expect(frames).toEqual(["from 0", "1% 1"]);
});

// WCAG 2.2.2: what moves by itself stops within five seconds, and «reducir
// movimiento» leaves the finished picture from the start.
it("the login animations end within 5 s and stop with reduced motion", () => {
  const moving = new Set<string>();
  const still = new Set<string>();
  postcss.parse(readAppCss()).walkDecls("animation", (decl) => {
    const rule = decl.parent as postcss.Rule;
    if (!rule.selector?.includes("login-")) return;
    const media = rule.parent as postcss.AtRule;
    const reduced = media.params?.includes("prefers-reduced-motion");
    for (const one of rule.selector.split(/,\s*/))
      (reduced ? still : moving).add(one);
    if (reduced) return expect(decl.value).toBe("none");
    expect(decl.value).not.toContain("infinite");
    // Eight people land one after another: --n goes from 0 to 7.
    const ms = decl.value
      .replace(/calc\((\d+)ms \+ var\(--n\) \* (\d+)ms\)/g, (_, a, b) =>
        String(Number(a) + 7 * Number(b)).concat("ms"),
      )
      .match(/\d+(?=ms)/g)!
      .map(Number);
    const times = Number(decl.value.match(/ms (\d+)(?=\s|$)/)?.[1] ?? 1);
    expect(ms[0] * times + (ms[1] ?? 0)).toBeLessThan(5000);
  });
  expect(moving.size).toBeGreaterThan(2);
  expect([...moving].filter((one) => !still.has(one))).toEqual([]);
});

// The owner chose these letters and their order (30/12/2026). A repeated pair
// would also break the row: each pair is its face's key and turn.
it("keeps the eight faces and their order", () => {
  const faces = [
    ...field().matchAll(
      /class="login-seat"[^>]*--n:(\d)[^>]*>.*?>([A-Z]{2})</g,
    ),
  ].map(([, turn, letters]) => [Number(turn), letters]);
  expect(faces).toEqual(
    ["UN", "ID", "OS", "PA", "RA", "SE", "RV", "IR"].map((x, i) => [i, x]),
  );
});

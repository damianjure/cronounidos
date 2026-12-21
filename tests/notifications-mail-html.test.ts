import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import {
  assignmentMail,
  type AssignmentMessage,
} from "@/lib/notifications/assignment-email";
import { mailHtml } from "@/lib/notifications/mail-html";

const origin = "https://crono.example.invalid";
const base = {
  meetingId: "92000000-0000-4000-8000-000000000009",
  title: "Reunión general",
  date: "2027-01-04",
  time: "10:00",
  roles: ["Sonido"],
};
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

// Pins the HTML that existing notices already produce, so new optional blocks
// in mail-html.ts cannot change it.
it.each([
  [
    "assigned",
    { ...base, kind: "assigned" },
    "b50b494ff587cf2d11a0a92e31200deaa0fcf1535727263b0e6f81a8a3c6185a",
  ],
  [
    "schedule_changed",
    { ...base, kind: "schedule_changed", previousDate: "2027-01-03" },
    "51291eccc65fcc77c1e39b83eecc177c7f9dfad6d6c035bfda75561f55524e1e",
  ],
  [
    "availability_asked",
    { ...base, kind: "availability_asked" },
    "b6a2fa5b68c2aa426a0db34c610aaf5a25a7ab177a7110b47b167de6ed896a39",
  ],
] as const)("keeps the HTML of the %s notice unchanged", (_name, m, hash) => {
  const html = assignmentMail(m as AssignmentMessage, origin).html;
  expect(sha(html)).toBe(hash);
});

it("keeps the HTML of a plain page without the new blocks unchanged", () => {
  const html = mailHtml({
    preheader: "Vista previa",
    kicker: "Prueba",
    title: "Título",
    blocks: [{ kind: "p", text: "Cuerpo." }],
    action: { kind: "button", label: "Abrir", href: `${origin}/x` },
    footnote: "Nota.",
    origin,
  });
  expect(sha(html)).toBe(
    "40cac236eb6ab736b5843044288dcf4cf7b2111a1ef6396ab3023182edc0c600",
  );
});

it("a rows block can carry a label, a state and a link per row", () => {
  const html = mailHtml({
    preheader: "Vista previa",
    kicker: "Prueba",
    title: "Título",
    blocks: [
      {
        kind: "rows",
        label: "TE TOCA",
        rows: [
          { label: "Jue 24 dic", value: "20:00", state: "Confirmado" },
          {
            label: "Dom 27 dic",
            value: "10:00",
            link: { label: "Confirmar", href: `${origin}/x` },
          },
        ],
      },
    ],
    action: null,
    origin,
  });
  expect(html).toContain("TE TOCA");
  expect(html).toContain("Confirmado");
  expect(html).toContain(`<a href="${origin}/x"`);
  expect(html.indexOf("TE TOCA")).toBeLessThan(html.indexOf("Jue 24 dic"));
});

it("the footer link can go after «Elegir qué avisos recibir»", () => {
  const input = {
    preheader: "Vista previa",
    kicker: "Prueba",
    title: "Título",
    blocks: [],
    action: null,
    footerLink: { label: "Dejar de recibir", href: `${origin}/y` },
    origin,
  };
  const first = mailHtml(input);
  expect(first.indexOf("Dejar de recibir")).toBeLessThan(
    first.indexOf("Elegir qué avisos recibir"),
  );
  const last = mailHtml({ ...input, footerLinkLast: true });
  expect(last.indexOf("Dejar de recibir")).toBeGreaterThan(
    last.indexOf("Elegir qué avisos recibir"),
  );
});

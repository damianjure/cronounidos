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
// The logo in the band, exactly once; without it the mail is the one approved
// before (30/12/2026), so the pins below still hold.
const LOGO = `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding: 0 10px 0 0; vertical-align: middle"><img src="${origin}/icons/mail-mark.png" width="24" height="28" alt="" style="display: block; border: 0"></td><td style="vertical-align: middle; color: #ffffff">`;
const withoutLogo = (html: string) => {
  expect(html.split(LOGO)).toHaveLength(2);
  expect(html.match(/<img/g)).toHaveLength(1);
  const [before, after] = html.split(LOGO);
  return before + after.replace("</td></tr></table>", "");
};

// Pins the HTML that existing notices already produce, so new optional blocks
// in mail-html.ts cannot change it. «Tu tarea» became «Tu puesto» on 30/12/2026:
// with the old word the HTML still gives the hash approved before.
it.each([
  [
    "assigned",
    { ...base, kind: "assigned" },
    "e0fe04205a507bca129120357bf7e31541843c88edb5aa8c3244d16d4a98b21d",
  ],
  [
    "schedule_changed",
    { ...base, kind: "schedule_changed", previousDate: "2027-01-03" },
    "d7a52c4f7e28429861c8177cc1a9eca972870622f275bd8f9608e5986b2f2e99",
  ],
  [
    "availability_asked",
    { ...base, kind: "availability_asked" },
    "67186f652989c4deb2e3379b48bac8955864a6487618af732661491f77f50a2d",
  ],
] as const)("keeps the HTML of the %s notice unchanged", (_name, m, hash) => {
  const html = assignmentMail(m as AssignmentMessage, origin).html;
  expect(sha(withoutLogo(html))).toBe(hash);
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
  expect(sha(withoutLogo(html))).toBe(
    "62a57055c8e76e01f36e0cc519f19c2e74d69545bc39c1b0ca4f4a36b908feb7",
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

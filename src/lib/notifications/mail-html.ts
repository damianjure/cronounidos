// HTML version of the notice emails, in the approved «Tinta» design
// (DESIGN.md › Correos, mocks in docs/correos/). Gmail for Android shapes it:
// tables only, background colors on the cells, no flex, no classes, and no
// image but the logo. Its dark mode also repaints colors: see `withLogo` and
// `action`.
// Mail clients take no CSS variables, so the approved mail palette is spelled
// out here (DESIGN.md › Correos); tests/design-tokens.test.ts exempts this file.
const INK = "#1b1b1f";
const SOFT = "#4c4c54";
const BOX = "#f1f1f3";
const ON_BAND = "#ffffff";
const LINE = "#d0d0d5";
const OUTLINE = "#4c4c54";
const CHIP = "#dadade";
const PAGE = "#e7e7ea";
const CARD = "#ffffff";
const font = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function esc(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c]!,
  );
}

export type MailBlock =
  | {
      kind: "p";
      text: string;
      strong?: boolean;
      soft?: boolean;
      // Sits 4 px under the line above instead of 20 px.
      tight?: boolean;
      // A link inside the line, then more text: «… <Avisá acá> y le llega…».
      link?: { label: string; href: string };
      after?: string;
    }
  | { kind: "note"; title: string; text: string }
  | { kind: "box"; label: string; value: string }
  | { kind: "change"; before?: string; now: string }
  // Small caps label over a box of numbered steps (08 «Cuenta aprobada»).
  | {
      kind: "steps";
      label: string;
      items: { title: string; text: string }[];
    }
  // Label and value pairs in one box, divided by lines (14 «Google»). A row may
  // add a small state line or a link under its value, and the block a small
  // caps label over the box (04 «Tu semana»).
  | {
      kind: "rows";
      label?: string;
      rows: {
        // Without it the value goes first («Libres ese día»).
        label?: string;
        value: string;
        state?: string;
        link?: { label: string; href: string };
      }[];
    }
  // Small caps label over a grid of day chips, five to a row (12 «Días»).
  | {
      kind: "chips";
      label: string;
      items: { top: string; bottom: string }[];
    };

export type MailHtmlInput = {
  preheader: string;
  // The small line in the band, after «Crono US · ».
  kicker: string;
  title: string;
  // A larger line in the band under the title.
  subtitle?: string;
  blocks: MailBlock[];
  action:
    | { kind: "button"; label: string; href: string }
    | { kind: "link"; label: string; href: string }
    | null;
  // A second, outlined button under the main one (11 «No puedo»).
  secondary?: { label: string; href: string };
  footnote?: string;
  // Replaces «Te llega porque tenés una cuenta en Crono US.» under the card.
  footer?: string;
  origin: string;
  // A link in the footer before «Elegir qué avisos recibir» (02 «Cambiar el horario del aviso»).
  footerLink?: { label: string; href: string };
  // Puts that link after «Elegir qué avisos recibir» (04 «Dejar de recibir el resumen»).
  footerLinkLast?: boolean;
  // «Elegir qué avisos recibir» in the footer; off for account and security mail.
  prefs?: boolean;
};

const table = (inner: string, style = "") =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: separate;${style}">${inner}</table>`;
const cell = (bg: string, style: string, inner: string) =>
  `<td bgcolor="${bg}" style="background-color: ${bg}; ${style}">${inner}</td>`;
const link = (href: string, text: string, extra = "") =>
  `<a href="${esc(href)}" style="color: ${INK}; text-decoration: underline; font-weight: 600;${extra}">${esc(text)}</a>`;

// The picture carries the name because of its width: Gmail for Android inverts
// small pictures in dark mode (up to 64 px), and the ring alone came out black
// on a white square. With images blocked, the alt says the name.
const withLogo = (origin: string, text: string) =>
  `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding: 0; vertical-align: middle"><img src="${esc(origin)}/icons/mail-logo.png" width="104" height="28" alt="Crono US" style="display: block; border: 0"></td><td style="vertical-align: middle; color: ${ON_BAND}">${text}</td></tr></table>`;

function block(b: MailBlock) {
  if (b.kind === "p")
    return `<p style="margin: ${b.tight ? 4 : 20}px 0 0; font-size: 16px; line-height: 1.55;${b.soft ? ` color: ${SOFT};` : ""}${b.strong ? " font-weight: 700;" : ""}">${esc(b.text)}${b.link ? ` ${link(b.link.href, b.link.label)}` : ""}${b.after ? ` ${esc(b.after)}` : ""}</p>`;
  if (b.kind === "note")
    return table(
      `<tr>${cell(BOX, "border-radius: 12px; padding: 12px 16px; font-size: 14px; line-height: 1.5", `<strong>${esc(b.title)}</strong> ${esc(b.text)}`)}</tr>`,
      " margin-top: 20px; border-radius: 12px",
    );
  if (b.kind === "box")
    return table(
      `<tr>${cell(BOX, "border-radius: 12px; padding: 12px 16px", `<span style="font-size: 14px; color: ${SOFT}; display: block">${esc(b.label)}</span><strong style="font-size: 16px; display: block; margin-top: 2px">${esc(b.value)}</strong>`)}</tr>`,
      " margin-top: 20px; border-radius: 12px",
    );
  if (b.kind === "steps") {
    const row = (i: number, step: { title: string; text: string }) =>
      `<tr><td valign="top" width="26" style="width: 26px; padding: 12px 0 12px 16px;${i ? ` border-top: 1px solid ${LINE};` : ""}"><span style="width: 26px; height: 26px; border-radius: 13px; background: ${CHIP}; color: ${INK}; font-weight: 700; font-size: 14px; display: inline-block; text-align: center; line-height: 26px">${i + 1}</span></td><td valign="top" style="padding: 12px 16px 12px 12px;${i ? ` border-top: 1px solid ${LINE};` : ""} font-size: 16px; line-height: 1.4"><strong>${esc(step.title)}</strong>${step.text ? `<br><span style="color: ${SOFT}; font-size: 14px;">${esc(step.text)}</span>` : ""}</td></tr>`;
    return `<p style="margin: 20px 0 0; font-size: 14px; font-weight: 600; color: ${SOFT}; letter-spacing: 0.05em">${esc(b.label)}</p>${table(
      `<tr>${cell(BOX, "border-radius: 12px", `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse;">${b.items.map((step, i) => row(i, step)).join("")}</table>`)}</tr>`,
      " margin-top: 8px; border-radius: 12px",
    )}`;
  }
  if (b.kind === "chips") {
    const PER_ROW = 5;
    const chip = (c: { top: string; bottom: string }) =>
      `<td valign="top" width="20%" style="padding: 4px">${table(`<tr>${cell(BOX, "border-radius: 8px; padding: 8px 0; text-align: center; font-size: 14px; line-height: 1.3", `<span style="color: ${SOFT};">${esc(c.top)}</span><br><strong style="font-size: 20px;">${esc(c.bottom)}</strong>`)}</tr>`, " border-radius: 8px")}</td>`;
    const rows: string[] = [];
    for (let i = 0; i < b.items.length; i += PER_ROW) {
      const line = b.items.slice(i, i + PER_ROW).map(chip);
      while (line.length < PER_ROW)
        line.push('<td width="20%" style="padding: 4px"></td>');
      rows.push(`<tr>${line.join("")}</tr>`);
    }
    return `<div style="margin-top: 20px"><span style="font-size: 14px; font-weight: 600; color: ${SOFT}; letter-spacing: 0.05em; display: block">${esc(b.label)}</span><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse; table-layout: fixed; margin: -4px 0; margin-top: 8px">${rows.join("")}</table></div>`;
  }
  if (b.kind === "rows") {
    const extra = (r: {
      state?: string;
      link?: { label: string; href: string };
    }) =>
      r.state
        ? `<span style="font-size: 14px; color: ${SOFT}; display: block; margin-top: 2px">${esc(r.state)}</span>`
        : r.link
          ? `<span style="font-size: 14px; display: block">${link(r.link.href, r.link.label, " display: inline-block; padding: 8px 0;")}</span>`
          : "";
    return `${b.label ? `<p style="margin: 20px 0 0; font-size: 14px; font-weight: 600; color: ${SOFT}; letter-spacing: 0.05em">${esc(b.label)}</p>` : ""}${table(
      `<tr>${cell(BOX, "border-radius: 12px", `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse;">${b.rows.map((r, i) => `<tr><td style="padding: 12px 16px;${i ? ` border-top: 1px solid ${LINE};` : ""}">${r.label ? `<span style="font-size: 14px; color: ${SOFT}; display: block">${esc(r.label)}</span>` : ""}<strong style="font-size: 16px; display: block;${r.label ? " margin-top: 2px" : ""}">${esc(r.value)}</strong>${extra(r)}</td></tr>`).join("")}</table>`)}</tr>`,
      ` margin-top: ${b.label ? 8 : 20}px; border-radius: 12px`,
    )}`;
  }
  const side = (label: string, value: string, strike: boolean) =>
    `<span style="font-size: 14px; color: ${SOFT}; font-weight: 600; letter-spacing: 0.05em; display: block">${label}</span><strong style="font-size: 16px; display: block; margin-top: 4px;${strike ? ` color: ${SOFT}; text-decoration: line-through; font-weight: 400;` : ""}">${esc(value)}</strong>`;
  const now = cell(
    BOX,
    "border-radius: 12px; padding: 12px 16px",
    side("AHORA", b.now, false),
  );
  const before =
    b.before === undefined
      ? ""
      : `${cell(BOX, "border-radius: 12px; padding: 12px 16px", side("ANTES", b.before, true))}<td width="8" style="width: 8px; font-size: 0; line-height: 0;">&nbsp;</td>`;
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse; margin-top: 20px"><tr>${before}${now}</tr></table>`;
}

function secondary(a: { label: string; href: string }) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse; margin-top: 12px"><tr><td>${table(
    `<tr><td bgcolor="${CARD}" align="center" style="background-color: ${CARD}; border-radius: 8px;"><a href="${esc(a.href)}" style="text-align: center; color: ${INK}; border: 1px solid ${OUTLINE}; text-decoration: none; font-weight: 600; font-size: 16px; padding: 13px 8px; border-radius: 8px; display: block; background-color: ${CARD}">${esc(a.label)}</a></td></tr>`,
  )}</td></tr></table>`;
}

// The border is what shows the button in dark mode, where the ink fill stays
// and the card turns almost as dark (1.1:1); Gmail lightens the border to 3.7:1.
function action(a: NonNullable<MailHtmlInput["action"]>) {
  if (a.kind === "link")
    return `<p style="margin: 20px 0 0; font-size: 16px">${link(a.href, a.label)}</p>`;
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse; margin-top: 20px"><tr><td>${table(
    `<tr><td bgcolor="${INK}" align="center" style="background-color: ${INK}; border-radius: 8px;"><a href="${esc(a.href)}" style="text-align: center; color: ${ON_BAND}; text-decoration: none; font-weight: 600; font-size: 16px; padding: 12px 8px; border: 2px solid ${OUTLINE}; border-radius: 8px; display: block; background-color: ${INK}">${esc(a.label)}</a></td></tr>`,
  )}</td></tr></table>`;
}

export function mailHtml(m: MailHtmlInput) {
  const choose = link(
    `${m.origin}/cuenta?abrir=notificaciones`,
    "Elegir qué avisos recibir",
  );
  const extra = m.footerLink && link(m.footerLink.href, m.footerLink.label);
  const links = (
    m.footerLinkLast
      ? [m.prefs === false ? "" : choose, extra]
      : [extra, m.prefs === false ? "" : choose]
  ).filter(Boolean);
  const prefs = links.length ? `<br>${links.join(" · ")}` : "";
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(m.title)}</title></head><body style="margin:0;background:${PAGE};"><div style="display:none;max-height:0;overflow:hidden;">${esc(m.preheader)}</div><table role="presentation" align="center" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: separate; max-width: 640px; width: 100%"><tr><td bgcolor="${PAGE}" style="margin: 0 auto; box-sizing: border-box; font-family: ${font}; color: ${INK}; background-color: ${PAGE}"><div style="padding: 24px 20px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: separate; margin-left: auto; margin-right: auto; max-width: 560px; width: 100%; border-radius: 16px"><tr><td bgcolor="${CARD}" style="border-radius: 16px; overflow: hidden; background-color: ${CARD}">${table(
    `<tr><td bgcolor="${INK}" style="color: ${ON_BAND}; padding: 24px; border-radius: 16px 16px 0 0; background-color: ${INK}">${withLogo(m.origin, `<span style="font-size: 14px; opacity: 0.9; display: block">· ${esc(m.kicker)}</span>`)}<h1 style="margin: 0; font-size: 24px; font-weight: 700; line-height: 1.2; margin-top: 12px">${esc(m.title)}</h1>${m.subtitle ? `<span style="font-size: 20px; display: block; margin-top: 4px">${esc(m.subtitle)}</span>` : ""}</td></tr>`,
    " border-radius: 16px 16px 0 0",
  )}<div style="padding: 4px 24px 24px">${m.blocks.map(block).join("")}${m.action ? action(m.action) : ""}${m.secondary ? secondary(m.secondary) : ""}${m.footnote ? `<p style="margin: 20px 0 0; font-size: 14px; line-height: 1.55; color: ${SOFT}">${esc(m.footnote)}</p>` : ""}</div></td></tr></table><div style="max-width: 560px; margin-left: auto; margin-right: auto; font-size: 14px; line-height: 1.5; color: ${SOFT}; text-align: center; margin-top: 20px">${esc(m.footer ?? "Te llega porque tenés una cuenta en Crono US.")}${prefs}</div></div></td></tr></table></body></html>`;
}

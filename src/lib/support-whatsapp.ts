import "server-only";

const MESSAGE = `Hola, estoy probando Crono US.
Quería hacer: 
Pasó esto, o cambiaría: `;

/**
 * «Escribinos por WhatsApp» (owner, 23/12/2026): where a tester tells us about
 * a problem. The number is configuration (`SUPPORT_WHATSAPP`, digits with the
 * country code); without a valid one there is no entry in the menu. The chat
 * opens with what to tell us already written; nothing personal is added.
 */
export function supportWhatsappHref(): string | null {
  const number = (process.env.SUPPORT_WHATSAPP ?? "").replace(/[\s+()-]/g, "");
  return /^[1-9]\d{7,14}$/.test(number)
    ? `https://wa.me/${number}?text=${encodeURIComponent(MESSAGE)}`
    : null;
}

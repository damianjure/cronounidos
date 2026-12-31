import type { NextConfig } from "next";
// CSP aplicada (17/10/2026), tras recorrer Preview en Report-Only sin
// violaciones propias. Ver docs/DECISIONS.md. Next.js necesita 'unsafe-inline'
// para sus scripts de hidratación mientras no se usen nonces. El toolbar de
// Vercel (vercel.live) solo se permite en Preview.
const supabase = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();
const supabaseWs = supabase.replace(/^http/, "ws");
const toolbar =
  process.env.VERCEL_ENV === "preview" ? "https://vercel.live" : "";
// React needs eval() only in development to rebuild call stacks; without it
// `next dev` never hydrates. Production builds never get 'unsafe-eval'.
const devEval = process.env.NODE_ENV === "development" ? "'unsafe-eval'" : "";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${devEval} ${toolbar}`
    .replace(/\s+/g, " ")
    .trim(),
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase}`.trim(),
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabaseWs}`.trim(),
  `frame-src ${toolbar || "'none'"}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
if (basePath !== "" && basePath !== "/crono")
  throw new Error("NEXT_PUBLIC_BASE_PATH debe estar vacío o ser /crono.");
// Simplificar por rol (B3): Respuestas, Avisos, Notas, Pedidos and
// Confirmaciones became the tabs of the Bandeja. The query string of the old
// address (meeting, notice, ok, error, oferta, responsable, ensayo, ver...)
// travels with it; when the destination names the same key (`tab`), Next lays
// the destination's over the old one, so the new tab always wins. Rules with
// `has` go before the general rule of the same source (the first match wins).
// A `#anchor` takes «Feedback» and «Disponibilidad» to their card in «Responder».
const toBandeja = (
  source: string,
  tab: "responder" | "leer" | "enviado",
  has?: { key: string; value?: string },
  hash = "",
) => ({
  source,
  destination: `/bandeja?tab=${tab}${hash}`,
  permanent: false,
  ...(has ? { has: [{ type: "query" as const, ...has }] } : {}),
});
const bandejaRedirects = [
  toBandeja(
    "/respuestas",
    "responder",
    { key: "tab", value: "feedback" },
    "#feedback",
  ),
  toBandeja(
    "/respuestas",
    "responder",
    { key: "tab", value: "disponibilidad" },
    "#disponibilidad",
  ),
  toBandeja("/respuestas", "responder"),
  toBandeja("/avisos", "leer"),
  toBandeja("/notas", "enviado", { key: "ver", value: "enviadas" }),
  toBandeja(
    "/notas",
    "leer",
    { key: "ver", value: "archivadas" },
    "#archivadas",
  ),
  toBandeja("/notas", "leer", { key: "archivadas", value: "1" }, "#archivadas"),
  toBandeja("/notas", "leer"),
  toBandeja("/pedidos", "enviado", { key: "ver", value: "(pedi|resueltos)" }),
  toBandeja("/pedidos", "enviado", { key: "respondidos", value: "1" }),
  toBandeja("/pedidos", "responder"),
  // Straight to the Bandeja: no hop through /respuestas.
  toBandeja("/confirmaciones", "responder"),
];
const config: NextConfig = {
  basePath,
  // Keep /crono/ inside the PWA scope; Next's default would strip its slash.
  skipTrailingSlashRedirect: Boolean(basePath),
  poweredByHeader: false,
  // Keep `next dev` from rewriting AGENTS.md with its own agent block.
  agentRules: false,
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async redirects() {
    // Pantallas retiradas: sus enlaces viejos (avisos ya enviados, marcadores)
    // siguen llegando a la pantalla que las absorbió.
    const retired = [
      {
        source: "/cronograma/:id/participacion",
        destination: "/cronograma/:id/cierre",
        permanent: false,
      },
      {
        source: "/cronograma/:id/participantes",
        destination: "/cronograma/:id/personas",
        permanent: false,
      },
      // Puestos lives in «Personas» (acortar-pantallas T6).
      {
        source: "/cronograma/:id/puestos",
        destination: "/cronograma/:id/personas",
        permanent: false,
      },
      ...bandejaRedirects,
    ];
    // Root is free today. Route it temporarily to this app without claiming
    // any other path, so a future unidos.digital website can replace it.
    if (!basePath || !process.env.APP_URL) return retired;
    const url = new URL(process.env.APP_URL);
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      ![basePath, `${basePath}/`].includes(url.pathname) ||
      (url.protocol !== "https:" &&
        !(
          url.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
        ))
    )
      throw new Error("APP_URL no coincide con el despliegue bajo /crono.");
    return [
      // Spoken shortcut (crono.unidos.digital): straight to the app, so it
      // still works once the root belongs to another website. First, so the
      // app never answers on a second address.
      {
        source: "/:path*",
        has: [{ type: "host", value: `crono.${url.hostname}` }],
        destination: `${url.origin}${basePath}/`,
        basePath: false,
        permanent: false,
      },
      ...retired,
      {
        source: "/",
        destination: `${url.origin}${basePath}/`,
        basePath: false,
        permanent: false,
      },
    ];
  },
  // The public presentation: one loose file, without the app nor a session.
  async rewrites() {
    return [{ source: "/conoce", destination: "/conoce.html" }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: `${basePath}/` },
        ],
      },
    ];
  },
};
export default config;

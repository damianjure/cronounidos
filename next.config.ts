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
      // Puestos and Confirmaciones live in «Personas» (acortar-pantallas T6).
      // Confirmaciones sends everyone to «Respuestas» (where a person answers for
      // themself and managers find «Responder por otras personas»). The query
      // string (meeting, ok, error) travels with it; the browser keeps the #anchor.
      {
        source: "/cronograma/:id/puestos",
        destination: "/cronograma/:id/personas",
        permanent: false,
      },
      {
        source: "/confirmaciones",
        destination: "/respuestas?tab=confirmar",
        permanent: false,
      },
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
      ...retired,
      {
        source: "/",
        destination: `${url.origin}${basePath}/`,
        basePath: false,
        permanent: false,
      },
    ];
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

import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

vi.mock("@/lib/auth-pages", () => ({ redirectSignedIn: async () => {} }));
vi.mock("@/lib/google-auth", () => ({ googleAuthEnabled: () => false }));
import Login from "@/app/ingresar/page";

// F1-19: lo que /ingresar muestra y pasa al formulario, sin jsdom: se recorre
// el árbol de elementos que devuelve la página.
type Node = { props?: Record<string, unknown> } | string | null | undefined;
function walk(node: unknown, visit: (n: Node) => void) {
  visit(node as Node);
  const n = node as { props?: { children?: unknown } } | null;
  const kids = n?.props?.children;
  if (Array.isArray(kids)) kids.forEach((k) => walk(k, visit));
  else if (kids !== undefined) walk(kids, visit);
}
const render = async (params: Record<string, string>) => {
  const tree = await Login({ searchParams: Promise.resolve(params) });
  const texts: string[] = [];
  let returnTo: unknown;
  walk(tree, (n) => {
    if (typeof n === "string") texts.push(n);
    else if (n?.props && "returnTo" in n.props) returnTo = n.props.returnTo;
  });
  return { texts, returnTo };
};

it("con ?aviso=sesion muestra el texto decidido y pasa la ruta al formulario", async () => {
  const out = await render({ aviso: "sesion", volver: "/calendario" });
  expect(out.texts).toContain("Tu sesión venció. Ingresá de nuevo.");
  expect(out.returnTo).toBe("/calendario");
});
it("sin aviso no muestra el texto de sesión vencida", async () => {
  const out = await render({});
  expect(out.texts).not.toContain("Tu sesión venció. Ingresá de nuevo.");
  expect(out.returnTo).toBeUndefined();
});

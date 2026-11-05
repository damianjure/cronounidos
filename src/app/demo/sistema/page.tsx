import { requireDemoSession } from "@/lib/auth-pages";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Button } from "@/components/ui/button";
import { isLength, tokenGroups } from "@/lib/design-system";

// Read from the single token source, after checking the session.
export const dynamic = "force-dynamic";
export const metadata = { title: "Sistema de diseño" };

export default async function DesignSystem() {
  await requireDemoSession();
  const groups = tokenGroups(
    readFileSync(join(process.cwd(), "src/app/tokens.css"), "utf8"),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Sistema de diseño</h1>
          <p className="muted">
            Fuente única: <code>src/app/tokens.css</code>. Cambiá el tema de la
            app para ver los valores en claro u oscuro.
          </p>
        </div>
      </div>
      <section className="panel" aria-labelledby="components-title">
        <h2 id="components-title">Componentes</h2>
        <div className="ds-row">
          <Button>Principal</Button>
          <Button variant="outline">Secundario</Button>
          <Button variant="ghost">Terciario</Button>
          <Button disabled>Deshabilitado</Button>
        </div>
        <div className="ds-row">
          <span className="pill">Etiqueta</span>
          <span className="coverage-badge" data-coverage="red">
            Crítico
          </span>
          <span className="coverage-badge" data-coverage="yellow">
            Parcial
          </span>
          <span className="coverage-badge" data-coverage="green">
            Cubierto
          </span>
        </div>
        <p className="notice">Aviso informativo.</p>
        <p className="notice error">Aviso de error.</p>
      </section>
      {groups.map((group) => (
        <section key={group.title} className="panel" aria-label={group.title}>
          <h2>{group.title}</h2>
          <ul className="ds-tokens">
            {group.tokens.map((token) => (
              <li key={token.name}>
                {isLength(token.light) ? (
                  <span
                    className="ds-length"
                    style={{ width: `var(${token.name})` }}
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className="ds-swatch"
                    style={{ background: `var(${token.name})` }}
                    aria-hidden="true"
                  />
                )}
                <code>{token.name}</code>
                <span className="muted">
                  {token.light}
                  {token.dark ? ` · oscuro ${token.dark}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

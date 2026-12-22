import type { ProgramDocument } from "@/lib/share-program/model";
// HTML rendering of the same document the PDF file draws. Used as the on-screen
// preview and, through print styles, for «Imprimir».
export function ProgramPreview({
  doc,
  logoSrc,
}: {
  doc: ProgramDocument;
  logoSrc: string;
}) {
  return (
    <article className="program-doc" aria-label="Vista previa del PDF">
      <header>
        {doc.logo && (
          // eslint-disable-next-line @next/next/no-img-element -- static app icon, also drawn into the PDF.
          <img
            className="program-doc-logo"
            src={logoSrc}
            alt="Logo de la organización"
          />
        )}
        {doc.overline && <p className="program-doc-overline">{doc.overline}</p>}
        <h2>{doc.title}</h2>
        {!!doc.meta.length && (
          <p className="program-doc-meta">{doc.meta.join(" · ")}</p>
        )}
      </header>
      {doc.rows.length ? (
        <ol>
          {doc.rows.map((row, index) => (
            <li key={index}>
              {(row.number || row.time) && (
                <span className="program-doc-when">
                  {row.number && (
                    <span className="program-doc-number">{row.number}</span>
                  )}
                  {row.time}
                </span>
              )}
              <div>
                <strong>{row.name}</strong>
                {row.details.map((detail, i) => (
                  <p key={i}>{detail}</p>
                ))}
              </div>
              {row.duration && (
                <span className="program-doc-duration">{row.duration}</span>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="program-doc-empty">
          El programa publicado no tiene actividades públicas.
        </p>
      )}
      {!!doc.footer.length && <footer>{doc.footer.join(" · ")}</footer>}
    </article>
  );
}

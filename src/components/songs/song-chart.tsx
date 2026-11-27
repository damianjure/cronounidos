import type { ChartSection } from "@/lib/chords";
import { meetingChart } from "@/lib/music/repertoire";

/**
 * El cifrado de una canción dibujado por secciones (Intro, Verso, Coro…). Es el
 * mismo en la ficha y en el repertorio de la reunión: en la reunión llega ya
 * transportado al tono elegido. Sin clases nuevas: el texto va en un `pre` que
 * conserva los saltos y los espacios.
 */
export function SongChart({
  sections,
  notice,
}: {
  sections: ChartSection[];
  notice: string | null;
}) {
  if (!sections.length) return null;
  return (
    <>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <div className="stack">
        {sections.map((section, index) => (
          <section key={`${section.title ?? "inicio"}-${index}`}>
            {section.title && <h3>{section.title}</h3>}
            <pre className="muted" style={{ whiteSpace: "pre-wrap" }}>
              {section.lines.join("\n")}
            </pre>
          </section>
        ))}
      </div>
    </>
  );
}

/**
 * El cifrado en la reunión (7.4): los acordes se guardan una vez en la canción
 * con el tono en que están escritos y la reunión elige el suyo, así que acá se
 * dibuja ya transportado. Si falta una de las dos puntas o el cifrado tiene algo
 * que no se entiende, sale tal como está con el aviso de `meetingChart`.
 */
export function MeetingSongChart({
  chords,
  chordsKey,
  meetingKey,
}: {
  chords: string | null | undefined;
  chordsKey: string | null | undefined;
  meetingKey: string | null | undefined;
}) {
  const view = meetingChart(chords, chordsKey, meetingKey);
  return <SongChart sections={view.sections} notice={view.notice} />;
}

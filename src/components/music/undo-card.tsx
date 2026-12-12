import { SubmitButton } from "@/components/submit-button";
import { agoText, type UndoOffer } from "@/lib/music/undo";

/**
 * «Deshacer» el último cambio, donde se hizo (F5.1, variante A aprobada el
 * 12/12/2026): quién y cuándo (sin repetir «Último cambio», lo dice el botón
 * y el aria-label), y un botón. Sin pantalla nueva. La base decide si
 * se puede (solo el último cambio, sin otro guardado en el medio); acá solo se
 * muestra lo que ya dijo que se puede.
 */
export function UndoCard({
  offer,
  action,
  fields,
  note,
  now,
}: {
  offer: UndoOffer;
  action: (form: FormData) => Promise<void>;
  /** Lo que la acción necesita además de la entrada (canción o reunión, y la búsqueda de la ficha). */
  fields: Record<string, string>;
  /** Una línea corta con lo que no se ve (a quién se avisa); sin nota, solo el botón. */
  note?: string;
  now?: Date;
}) {
  const ago = agoText(offer.at, now);
  return (
    <section className="undo-card" aria-label="Deshacer el último cambio">
      <p className="muted">
        {offer.actorName ?? "Alguien"}
        {ago ? ` · ${ago}` : ""}
      </p>
      <div className="undo-row">
        <form action={action}>
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <input type="hidden" name="entryId" value={offer.entryId} />
          <SubmitButton variant="outline" pendingText="Deshaciendo…">
            Deshacer
          </SubmitButton>
        </form>
        {note ? <p className="muted">{note}</p> : null}
      </div>
    </section>
  );
}

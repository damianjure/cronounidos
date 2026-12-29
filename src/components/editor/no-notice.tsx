"use client";
import { Button } from "@/components/ui/button";
import type { Catalog } from "@/lib/editor/model";

/** Who leads the activity, and how somebody else joins them. */
export type Conduct = {
  chosen: ReadonlySet<string>;
  add: (personId: string) => Promise<void>;
};

/**
 * Assignment notices come only from «Conduce» and the posts: a person named in
 * a part, a parallel activity or a message gets none for it. Says so where the
 * person is chosen, and offers the way to have them told when there is one.
 */
export function NoNotice({
  personId,
  by,
  people,
  conduct,
  disabled,
  canAdd = true,
}: {
  personId: string | null | undefined;
  /** What gives no notice, after «No le llega aviso por»: «esta parte». */
  by: string;
  people: Catalog["people"];
  conduct: Conduct;
  disabled: boolean;
  /** False when adding them would show a name that is kept hidden. */
  canAdd?: boolean;
}) {
  const person = people.find((p) => p.id === personId);
  if (!person) return null;
  if (person.noAccount || person.blocked)
    return (
      <p className="muted">
        {person.noAccount
          ? "No le llega aviso: no tiene cuenta."
          : "No le llega aviso: su cuenta no está activa."}
      </p>
    );
  if (conduct.chosen.has(person.id)) return null;
  return (
    <div className="stack-compact">
      <p className="muted">No le llega aviso por {by}.</p>
      {canAdd && (
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          aria-label={`Sumar a ${person.name} a quienes conducen`}
          onClick={() => void conduct.add(person.id)}
        >
          Sumar a quienes conducen
        </Button>
      )}
    </div>
  );
}

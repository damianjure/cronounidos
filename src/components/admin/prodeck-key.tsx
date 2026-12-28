"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  regenerateProDeckKey,
  revokeProDeckKey,
  type ProDeckKeyResult,
} from "@/app/(interno)/administracion/iglesia/actions";

const since = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    dateStyle: "medium",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(iso));

function Copyable({ label, value }: { label: string; value: string }) {
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setFailed(false);
      toast.success(`${label} copiada`);
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <div>
        <strong>{label}</strong>
        <p className="muted break-all">{value}</p>
      </div>
      <div>
        <Button type="button" variant="outline" onClick={() => void copy()}>
          Copiar {label.toLowerCase()}
        </Button>
      </div>
      {failed && (
        <p className="form-message error" role="alert">
          No se pudo copiar. Seleccioná el texto y copialo a mano.
        </p>
      )}
    </>
  );
}

/** The church's key for ProDeck: shown once, in the answer that creates it. */
export function ProDeckKey({
  orgId,
  createdAt,
  address,
}: {
  orgId: string;
  createdAt: string | null;
  address: string;
}) {
  const [dialog, confirm] = useConfirm();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ProDeckKeyResult | null>(null);
  // Kept apart: a later failure must not take away a key shown only once.
  const [done, setDone] = useState<ProDeckKeyResult | null>(null);
  const run = (action: typeof regenerateProDeckKey) =>
    startTransition(async () => {
      const answer = await action(orgId).catch(() => ({
        ok: false,
        message: "No se pudo completar. Revisá la conexión y reintentá.",
      }));
      setResult(answer);
      if (answer.ok) setDone(answer);
    });
  const regenerate = async () => {
    const ok = await confirm({
      title: "¿Regenerar la clave?",
      description: "ProDeck deja de leer hasta que pegues la nueva.",
      confirmLabel: "Regenerar clave",
      cancelLabel: "Volver",
      destructive: true,
    });
    if (ok) run(regenerateProDeckKey);
  };
  const revoke = async () => {
    const ok = await confirm({
      title: "¿Anular la clave?",
      description: "ProDeck deja de leer Crono US en el acto.",
      confirmLabel: "Anular clave",
      cancelLabel: "Volver",
      destructive: true,
    });
    if (ok) run(revokeProDeckKey);
  };
  // The answer of this visit is newer than what the page loaded with.
  const active = done ? done.key !== undefined : createdAt !== null;
  return (
    <section
      className="panel stack-compact"
      aria-labelledby="prodeck-key-title"
      aria-busy={pending}
    >
      <h2 id="prodeck-key-title">Clave para ProDeck</h2>
      <p className="muted">
        Muestra en la cabina el orden de la reunión y la actividad en vivo.
      </p>
      {!done && (
        <p className="muted">
          {createdAt
            ? `Clave activa desde el ${since(createdAt)}.`
            : "Todavía no hay una clave."}
        </p>
      )}
      {active && <Copyable label="Dirección" value={address} />}
      {done?.key && <Copyable label="Clave" value={done.key} />}
      {result && (
        <p
          className={result.ok ? "form-message" : "form-message error"}
          role={result.ok ? "status" : "alert"}
        >
          {result.message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {active ? (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => void regenerate()}
            >
              Regenerar clave
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => void revoke()}
            >
              Anular clave
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => run(regenerateProDeckKey)}
          >
            Crear clave
          </Button>
        )}
      </div>
      {dialog}
    </section>
  );
}

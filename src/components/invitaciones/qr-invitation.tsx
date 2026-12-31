"use client";
import {
  useActionState,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  closeQrLink,
  createQrLink,
  loadQrLevels,
} from "@/app/(interno)/mi-area/invitaciones-actions";
import { qrLevelOptions, QR_NOTE, type QrLevel } from "@/lib/qr-invitation";
import { qrSvgFor } from "@/lib/qr-code";
import { useLeaving } from "@/lib/motion";

/**
 * Plan 6.3 · «Mostrar QR» junto al «Enlace para Integrantes» (DECISIONS
 * 25/11/2026): el mismo enlace de un uso, dibujado como código, con tope de 10
 * minutos y el rol que el servidor permite entregar a quien lo muestra.
 * Al abrir se genera; al cerrar se anula. La persona que lo escanea entra por
 * `/unirse` (misma pantalla del enlace) y acepta la oferta en Inicio.
 */
export function QrInvitation({
  team,
  teamName,
  areaKey,
  person,
}: {
  team: string;
  teamName: string;
  areaKey?: string | null;
  /** The code of one record's link: always Integrante, no role to choose. */
  person?: { id: string; name: string };
}) {
  const id = useId();
  const personId = person?.id;
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const release = useRef<HTMLFormElement>(null);
  const shutOnce = useRef(false);
  const [open, setOpen] = useState(false);
  const [levels, setLevels] = useState<QrLevel[] | null>(null);
  const [level, setLevel] = useState<QrLevel | null>(null);
  const [state, action, pending] = useActionState(createQrLink, {
    message: "",
  });
  const [, close] = useActionState(closeQrLink, { message: "" });
  const options = useMemo(
    () => qrLevelOptions(levels ?? [], { name: teamName, areaKey }),
    [levels, teamName, areaKey],
  );

  // El servidor dice qué roles puede entregar esta persona en este equipo.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const allowed: Promise<QrLevel[]> = personId
      ? Promise.resolve(["collaborator"])
      : loadQrLevels(team);
    allowed.then((list) => {
      if (!alive) return;
      setLevels(list);
      setLevel((current) => current ?? list[0] ?? null);
    });
    return () => {
      alive = false;
    };
  }, [open, team, personId]);

  // Cada apertura, y cada cambio de rol, genera un código nuevo: el anterior
  // deja de existir en la base.
  useEffect(() => {
    if (open && level) form.current?.requestSubmit();
  }, [open, level]);

  useLeaving(dialog);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open) shutOnce.current = false;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  // Cerrar la pantalla anula el código: el id vuelve al servidor y la fila deja
  // de servir. Si el navegador se cierra sin avisar, el tope de 10 minutos es
  // la red de seguridad (así lo decide la decisión del 25/11/2026).
  function shut() {
    if (shutOnce.current) return;
    shutOnce.current = true;
    setOpen(false);
    if (dialog.current?.open) dialog.current.close();
    if (state.linkId) release.current?.requestSubmit();
  }

  const svg = useMemo(
    () => (state.url ? qrSvgFor(state.url) : null),
    [state.url],
  );

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        Mostrar QR
      </Button>
      {/* Estilo de diálogo nativo de la app (el mismo de la solicitud de
          equipos): trae el velo, el ancho y el ocultado del diálogo cerrado.
          No se agrega CSS: los tokens y las clases viven en globals.css. */}
      <dialog
        ref={dialog}
        className="team-request-dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onClose={shut}
        onCancel={(event) => {
          event.preventDefault();
          shut();
        }}
      >
        <h2 id={`${id}-title`}>
          {person ? `QR para ${person.name}` : "QR para sumar a alguien"}
        </h2>
        <p>{QR_NOTE}</p>
        {levels && levels.length === 0 ? (
          <p>No podés generar un código en este equipo.</p>
        ) : (
          <>
            {options.length > 1 ? (
              <label className="field" htmlFor={`${id}-level`}>
                Entra como
                <select
                  id={`${id}-level`}
                  value={level ?? ""}
                  disabled={pending}
                  onChange={(event) => {
                    const next = event.target.value;
                    setLevel(
                      next === "responsible" ? "responsible" : "collaborator",
                    );
                  }}
                >
                  {options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>
                <strong>{options[0]?.label ?? ""}</strong>
              </p>
            )}
            <form ref={form} action={action} hidden>
              <input type="hidden" name="team" value={team} />
              <input type="hidden" name="level" value={level ?? ""} />
              {person && (
                <input type="hidden" name="person" value={person.id} />
              )}
            </form>
            <form ref={release} action={close} hidden>
              <input type="hidden" name="linkId" value={state.linkId ?? ""} />
            </form>
            {state.url && svg ? (
              <div style={{ display: "grid", justifyItems: "center" }}>
                <svg
                  viewBox={`0 0 ${svg.size} ${svg.size}`}
                  width={240}
                  height={240}
                  role="img"
                  aria-label={`Código QR para entrar a ${teamName}`}
                  shapeRendering="crispEdges"
                >
                  <rect
                    width={svg.size}
                    height={svg.size}
                    fill="var(--paper)"
                  />
                  <path d={svg.path} fill="var(--paper-ink)" />
                </svg>
              </div>
            ) : null}
            {pending ? <p role="status">Generando el código…</p> : null}
            {state.message && !pending ? (
              <p
                className={state.ok ? "form-message" : "form-message error"}
                role={state.ok ? "status" : "alert"}
              >
                {state.message}
              </p>
            ) : null}
          </>
        )}
        <div className="confirm-actions">
          <Button type="button" variant="outline" onClick={shut}>
            Listo
          </Button>
        </div>
      </dialog>
    </>
  );
}

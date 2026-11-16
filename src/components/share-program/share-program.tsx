"use client";
import { designTokens } from "@/lib/design-tokens";
import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { ChevronDown, Download, Printer, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareWhatsApp } from "@/components/agenda/share-whatsapp";
import { appBasePath, appPath } from "@/lib/app-path";
import { publicAgendaUrl } from "@/lib/share";
import {
  activeCount,
  defaultTeamOptions,
  lockedTeamFields,
  publicDocument,
  teamDocument,
  teamFields,
  type PublishedProgram,
  type TeamGroup,
  type TeamOptions,
} from "@/lib/share-program/model";
import { programPdf, type PdfLogo } from "@/lib/share-program/pdf";
import { ProgramPreview } from "./program-preview";

const LOGO = "/icons/icon-192.png";
const groupTitles: Record<TeamGroup, string> = {
  header: "Encabezado",
  blocks: "Bloques",
  footer: "Pie del documento",
};
const locked = (group: TeamGroup, key: string) =>
  (lockedTeamFields as Record<string, readonly string[]>)[group]?.includes(
    key,
  ) ?? false;

// The PNG app icon becomes a JPEG on white so the PDF can embed it directly.
async function loadLogo(): Promise<PdfLogo | undefined> {
  const image = new Image();
  image.src = appPath(LOGO);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  context.fillStyle = designTokens.paper;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/jpeg", 0.92),
  );
  if (!blob) return undefined;
  return {
    jpeg: new Uint8Array(await blob.arrayBuffer()),
    width: canvas.width,
    height: canvas.height,
  };
}
function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ShareProgram({
  program,
  hasDraft,
}: {
  program: PublishedProgram;
  hasDraft: boolean;
}) {
  const [kind, setKind] = useState<"public" | "team">("team");
  const [options, setOptions] = useState<TeamOptions>(() =>
    defaultTeamOptions(program.title),
  );
  const [open, setOpen] = useState<TeamGroup | null>("blocks");
  const [preview, setPreview] = useState(false);
  const [generatedAt, setGeneratedAt] = useState(() => new Date());
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const doc = useMemo(() => {
    if (kind === "public") return publicDocument(program);
    const publicLink =
      typeof window === "undefined"
        ? undefined
        : publicAgendaUrl(
            window.location.origin,
            appBasePath(),
            program.meetingId,
          );
    return teamDocument(program, options, { generatedAt, publicLink });
  }, [kind, program, options, generatedAt]);

  function toggle(group: TeamGroup, key: string) {
    setOptions((current) => ({
      ...current,
      [group]: {
        ...current[group],
        [key]: !(current[group] as Record<string, boolean>)[key],
      },
    }));
  }
  // The generation time is stamped when the file is actually produced (A48).
  function stamp() {
    const now = new Date();
    flushSync(() => setGeneratedAt(now));
    return kind === "public"
      ? publicDocument(program)
      : teamDocument(program, options, {
          generatedAt: now,
          publicLink: publicAgendaUrl(
            window.location.origin,
            appBasePath(),
            program.meetingId,
          ),
        });
  }
  async function file() {
    const current = stamp();
    const logo = current.logo
      ? await loadLogo().catch(() => undefined)
      : undefined;
    const bytes = programPdf(current, logo);
    return new File([bytes.buffer as ArrayBuffer], current.fileName, {
      type: "application/pdf",
    });
  }
  async function run(action: "download" | "share") {
    setBusy(true);
    setStatus("");
    try {
      const pdf = await file();
      if (action === "share" && navigator.canShare?.({ files: [pdf] })) {
        try {
          await navigator.share({ files: [pdf], title: doc.title });
          setStatus("Listo para compartir.");
        } catch (error) {
          if ((error as Error).name === "AbortError") return;
          // COMP-7: the PDF exists; if the browser refused to share it (Safari
          // drops the tap's permission while the PDF is generated), hand it over
          // as a download instead of calling it a failure.
          download(pdf);
          setStatus(
            "No se pudo abrir el menú de compartir: se descargó el PDF para que lo envíes manualmente.",
          );
        }
        return;
      }
      download(pdf);
      setStatus(
        action === "share"
          ? "Este navegador no permite compartir archivos: se descargó el PDF para que lo envíes manualmente."
          : "PDF descargado.",
      );
    } catch {
      setStatus("No se pudo generar el PDF. Probá de nuevo o usá Imprimir.");
    } finally {
      setBusy(false);
    }
  }
  function print() {
    stamp();
    window.print();
  }
  const empty = doc.rows.length === 0;

  return (
    <div className="share-program">
      {hasDraft && (
        <p className="notice no-print">
          Hay cambios sin publicar. El PDF usa solo la versión publicada.
        </p>
      )}
      {!preview ? (
        <div className="share-program-config no-print">
          <fieldset className="share-program-kind">
            <legend>Tipo de PDF</legend>
            <label>
              <input
                type="radio"
                name="kind"
                checked={kind === "public"}
                onChange={() => setKind("public")}
              />
              <span>
                <strong>Público</strong>
                <small>Solo bloques públicos, sin personas.</small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="kind"
                checked={kind === "team"}
                onChange={() => setKind("team")}
              />
              <span>
                <strong>Equipo</strong>
                <small>
                  Incluye bloques internos. Sin notas ni indicaciones.
                </small>
              </span>
            </label>
          </fieldset>
          {kind === "public" ? (
            <p className="muted">
              El PDF público siempre muestra lo mismo que el programa público:
              bloques públicos con horario y duración.
            </p>
          ) : (
            (Object.keys(teamFields) as TeamGroup[]).map((group) => {
              const expanded = open === group;
              const fields = teamFields[group] as Record<string, string>;
              const values = options[group] as Record<string, boolean>;
              return (
                <section
                  key={group}
                  className={`share-program-group${expanded ? " is-open" : ""}`}
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={`share-group-${group}`}
                    onClick={() => setOpen(expanded ? null : group)}
                  >
                    <span>
                      <strong>{groupTitles[group]}</strong>
                      <small>
                        {activeCount(options, group)} campos activos
                      </small>
                    </span>
                    <ChevronDown aria-hidden="true" />
                  </button>
                  {expanded && (
                    <div id={`share-group-${group}`}>
                      {Object.entries(fields).map(([key, label]) => (
                        <label key={key} className="share-program-switch">
                          <span>
                            {label}
                            {locked(group, key) && (
                              <small> · siempre visible</small>
                            )}
                          </span>
                          <input
                            type="checkbox"
                            role="switch"
                            checked={values[key]}
                            disabled={locked(group, key)}
                            onChange={() => toggle(group, key)}
                          />
                        </label>
                      ))}
                      {group === "header" && options.header.title && (
                        <label className="share-program-title">
                          Título del documento
                          <input
                            className="input"
                            value={options.customTitle}
                            maxLength={120}
                            onChange={(event) =>
                              setOptions((current) => ({
                                ...current,
                                customTitle: event.target.value,
                              }))
                            }
                          />
                        </label>
                      )}
                    </div>
                  )}
                </section>
              );
            })
          )}
          <p className="muted">Solo programa publicado.</p>
          <Button type="button" onClick={() => setPreview(true)}>
            Ver vista previa
          </Button>
        </div>
      ) : (
        <div className="share-program-preview">
          <div className="share-program-actions no-print">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPreview(false)}
            >
              Volver a configurar
            </Button>
            <Button
              type="button"
              disabled={busy || empty}
              onClick={() => run("download")}
            >
              <Download aria-hidden="true" /> Descargar
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || empty}
              onClick={print}
            >
              <Printer aria-hidden="true" /> Imprimir
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || empty}
              onClick={() => run("share")}
            >
              <Share2 aria-hidden="true" /> Compartir
            </Button>
            {kind === "public" && (
              <ShareWhatsApp
                meetingId={program.meetingId}
                title={program.title}
                date={program.date}
              />
            )}
          </div>
          <p className="muted no-print" role="status">
            {status}
          </p>
          <div className="share-program-sheet">
            <ProgramPreview doc={doc} logoSrc={appPath(LOGO)} />
          </div>
        </div>
      )}
    </div>
  );
}

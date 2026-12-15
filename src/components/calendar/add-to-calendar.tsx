"use client";
import { CalendarPlus, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  hasCalendarLink,
  regenerateCalendarLink,
} from "@/app/(interno)/calendario/actions";
import { Button } from "@/components/ui/button";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { connectCalendar } from "@/lib/calendar/connect";
import { appleCalendarUrl, googleCalendarUrl } from "@/lib/calendar/feed";

const APPS = {
  google: {
    label: "Google Calendar",
    detail: "También en Android",
    href: googleCalendarUrl,
  },
  apple: {
    label: "Calendario de Apple",
    detail: "iPhone, iPad y Mac",
    href: appleCalendarUrl,
  },
};
type App = keyof typeof APPS;
const TITLE = "Agregar a mi calendario";

/**
 * Asks where the person wants their turns: Google, Apple or only in the app.
 * Nothing is downloaded: the calendar subscribes to the private link.
 */
export function AddToCalendar({ as }: { as: "row" | "icon" }) {
  const sheet = useDetailStack<true>();
  const [chosen, setChosen] = useState<App | null>(null);
  const [pending, setPending] = useState(false);
  // The replacement is asked inside the sheet, not in a dialog over it.
  const [asking, setAsking] = useState(false);
  const answer = useRef<(replace: boolean) => void>(() => {});
  // Kept for the visit, so trying the other app does not replace the link.
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  const choose = async (app: App) => {
    setError("");
    if (url) return setChosen(app);
    setPending(true);
    const result = await connectCalendar({
      hasLink: hasCalendarLink,
      confirm: () =>
        new Promise<boolean>((resolve) => {
          answer.current = (replace) => {
            setAsking(false);
            resolve(replace);
          };
          setAsking(true);
        }),
      create: () => {
        const form = new FormData();
        form.set("kind", "personal");
        return regenerateCalendarLink({ message: "" }, form);
      },
    }).catch(() => ({ error: "No pudimos conectar. Probá de nuevo." }));
    setPending(false);
    if (!result) return;
    if ("error" in result) return setError(result.error);
    setUrl(result.url);
    setChosen(app);
  };

  const open = () => {
    answer.current(false);
    setChosen(null);
    setError("");
    sheet.openRoot(true);
  };
  return (
    <>
      {as === "row" ? (
        <button type="button" onClick={open}>
          <span className="tap-row-icon" aria-hidden="true">
            <CalendarPlus size={18} />
          </span>
          <span className="tap-row-text">
            <strong>{TITLE}</strong>
          </span>
          <ChevronRight
            size={18}
            aria-hidden="true"
            className="tap-row-arrow"
          />
        </button>
      ) : (
        <button
          type="button"
          className="icon-button"
          aria-label={TITLE}
          onClick={open}
        >
          <CalendarPlus size={20} aria-hidden="true" />
        </button>
      )}
      {/* Portal: the list row styles must not reach into the sheet. */}
      {sheet.current &&
        createPortal(
          <DetailSheet
            title={chosen ? APPS[chosen].label : TITLE}
            subtitle={chosen ? undefined : "Se suman todos tus turnos"}
            onBack={chosen ? () => setChosen(null) : undefined}
            onClose={() => sheet.close()}
          >
            {asking ? (
              <>
                <h3>¿Reemplazar tu enlace?</h3>
                <p>Ya tenés un calendario conectado: dejará de actualizarse.</p>
                <p className="editor-toolbar">
                  <Button type="button" onClick={() => answer.current(true)}>
                    Reemplazar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => answer.current(false)}
                  >
                    Volver
                  </Button>
                </p>
              </>
            ) : chosen ? (
              <>
                <p>
                  <Button asChild>
                    <a
                      href={APPS[chosen].href(url)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir {APPS[chosen].label}
                    </a>
                  </Button>
                </p>
                <p className="muted">
                  Se actualiza solo; puede tardar unas horas.
                </p>
              </>
            ) : (
              <ul className="directory-list tap-list">
                {(Object.keys(APPS) as App[]).map((app) => (
                  <li className="tap-row" key={app}>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void choose(app)}
                    >
                      <span className="tap-row-text">
                        <strong>{APPS[app].label}</strong>
                        <small>{APPS[app].detail}</small>
                      </span>
                      <ChevronRight
                        size={18}
                        aria-hidden="true"
                        className="tap-row-arrow"
                      />
                    </button>
                  </li>
                ))}
                <li className="tap-row">
                  <Link href="/calendario">
                    <span className="tap-row-text">
                      <strong>Solo en Crono Us</strong>
                      <small>Ya está en Calendario</small>
                    </span>
                    <ChevronRight
                      size={18}
                      aria-hidden="true"
                      className="tap-row-arrow"
                    />
                  </Link>
                </li>
              </ul>
            )}
            {error && (
              <p role="alert" className="notice error">
                {error}
              </p>
            )}
          </DetailSheet>,
          document.body,
        )}
    </>
  );
}

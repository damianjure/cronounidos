"use client";
import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeftRight,
  CalendarCheck,
  CalendarDays,
  FileCheck2,
  FileText,
  MessageSquare,
  MessageSquareQuote,
  Radio,
  UserCheck,
  UserPlus,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { GapPanel } from "@/components/bandeja/gap-panel";
import { useWide } from "@/components/meeting/meeting-desk";
import { pickInbox, type InboxRow } from "@/lib/bandeja-desk";

const ICONS: Record<InboxRow["kind"], LucideIcon> = {
  vivo: Radio,
  turno: CalendarCheck,
  reemplazo: ArrowLeftRight,
  disponibilidad: CalendarDays,
  invitacion: UserPlus,
  ensayo: CalendarDays,
  responsable: UserCheck,
  pedido: MessageSquare,
  feedback: MessageSquareQuote,
  aprobar: FileCheck2,
  devuelto: FileText,
  persona: UserPlus,
  cuenta: UserPlus,
  revision: UserCheck,
  puesto: UserX,
  cambio: ArrowLeftRight,
};

const Inbox = createContext<{
  wide: boolean;
  current: string | null;
  say: (text: string) => void;
}>({ wide: false, current: null, say: () => {} });

/**
 * «Responder» on a computer: choose at the left, answer at the right with the
 * same card a phone draws. A phone gets the list as it always was.
 */
export function InboxDesk({
  rows,
  top,
  footer,
  children,
}: {
  rows: InboxRow[];
  /** What the last answer said, and what could not be read. */
  top: ReactNode;
  /** What is already answered, and the ways out. */
  footer: ReactNode;
  children: ReactNode;
}) {
  const wide = useWide() && rows.length > 0;
  const [chosen, setChosen] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const pane = useRef<HTMLElement>(null);
  const keys = rows.map((row) => row.key).join(" ");
  const current =
    chosen && rows.some((row) => row.key === chosen)
      ? chosen
      : (rows[0]?.key ?? null);

  // The address and its old anchors say which one is open, also after an answer.
  useEffect(() => {
    if (!wide) return;
    const read = (fromHash: boolean) => {
      const query = new URLSearchParams(location.search);
      const target = location.hash
        ? document.getElementById(location.hash.slice(1))
        : null;
      const anchor =
        target?.closest<HTMLElement>("[data-inbox-key]")?.dataset.inboxKey;
      setChosen(
        pickInbox(keys.split(" "), {
          item: fromHash ? null : query.get("item"),
          anchor,
          meeting: query.get("meeting"),
        }),
      );
      // It was hidden when the browser looked for it.
      if (target) requestAnimationFrame(() => target.scrollIntoView());
    };
    read(false);
    const onHash = () => read(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [wide, keys]);

  const pick = (key: string) => {
    const url = new URL(location.href);
    url.searchParams.set("item", key);
    url.hash = "";
    history.replaceState(null, "", url);
    setChosen(key);
    setSaid("");
    pane.current?.scrollTo(0, 0);
  };

  if (!wide)
    return (
      <>
        {said && (
          <p className="notice" role="status">
            {said}
          </p>
        )}
        {top}
        {children}
        {footer}
      </>
    );
  return (
    <Inbox.Provider value={{ wide, current, say: setSaid }}>
      <div className="work-desk inbox-desk" data-fill>
        <div className="work-pane" data-list>
          <nav aria-label="Para responder">
            <ul className="inbox-rows">
              {rows.map((row) => {
                const Icon = ICONS[row.kind];
                return (
                  <li key={row.key}>
                    <Link
                      className="work-row"
                      href={`/bandeja?tab=responder&item=${row.key}`}
                      aria-current={row.key === current ? "true" : undefined}
                      onClick={(event) => {
                        // A new tab or window opens its own screen.
                        if (event.metaKey || event.ctrlKey || event.shiftKey)
                          return;
                        event.preventDefault();
                        pick(row.key);
                      }}
                    >
                      <Icon size={20} aria-hidden="true" />
                      <span>
                        <strong>{row.title}</strong>
                        <small>{row.detail}</small>
                      </span>
                      {row.days && (
                        <small className="inbox-days">
                          {row.days} {row.days === 1 ? "día" : "días"}
                        </small>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="inbox-foot">{footer}</div>
        </div>
        <section
          className="work-pane inbox-detail"
          aria-label="Elegido"
          ref={pane}
        >
          {said && (
            <p className="notice" role="status">
              {said}
            </p>
          )}
          {top}
          {children}
        </section>
      </div>
    </Inbox.Provider>
  );
}

/** One thing of the list: on a computer only the chosen one shows. */
export function InboxPanel({
  itemKey,
  fold,
  gap,
  children,
}: {
  itemKey: string;
  /** The turns that wait folded on a phone. */
  fold?: { open: boolean; title?: string; detail: ReactNode };
  /** A hole of the person's team: the computer draws who can take it. */
  gap?: { meetingId: string; teamId: string };
  children: ReactNode;
}) {
  const { wide, current, say } = useContext(Inbox);
  const id = `bandeja-${itemKey}`;
  if (!wide)
    return fold ? (
      <details
        id={id}
        className="fold-row"
        name="bandeja-turno"
        open={fold.open}
      >
        <summary>
          <strong>{fold.title}</strong>
          <small>{fold.detail}</small>
        </summary>
        {children}
      </details>
    ) : (
      children
    );
  const active = itemKey === current;
  return (
    <div data-inbox-key={itemKey} hidden={!active}>
      {gap ? (
        <div id={id} className="bandeja-item">
          <GapPanel
            meetingId={gap.meetingId}
            teamId={gap.teamId}
            active={active}
            onDone={say}
          />
        </div>
      ) : fold ? (
        <div id={id} className="bandeja-item">
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
}

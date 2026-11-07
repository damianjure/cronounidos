"use client";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dateLabel } from "@/lib/date-label";
import { minutesLabel } from "@/lib/live/model";
import {
  freeTimeLabel,
  guestLabel,
  type AgendaBlock,
} from "@/lib/agenda/model";
// Printable run sheet built only from the blocks this session may already see.
export function PrintSheet({
  title,
  date,
  blocks,
}: {
  title: string;
  date?: string;
  blocks: AgendaBlock[];
}) {
  return (
    <section className="print-only print-sheet" aria-hidden="true">
      <h2>{[title, date && dateLabel(date)].filter(Boolean).join(" · ")}</h2>
      <ol>
        {blocks.map((block) =>
          block.header ? (
            <li key={block.id}>
              <h3>{block.name}</h3>
            </li>
          ) : (
            <li key={block.id}>
              <p>
                <strong>
                  {block.start} ·{" "}
                  {block.free ? freeTimeLabel(block.name) : block.name}
                </strong>{" "}
                · {minutesLabel(block.durationSeconds)}
              </p>
              {!!block.guests?.length && (
                <p>Invitado: {block.guests.map(guestLabel).join(", ")}</p>
              )}
              {block.teams.map((team) => (
                <p key={team.id}>
                  {team.name}
                  {team.people.length
                    ? `: ${team.people.map((p) => `${p.name}${p.role ? ` (${p.role})` : ""}`).join(", ")}`
                    : ""}
                </p>
              ))}
              {block.sections.map((section) => (
                <div key={section.title}>
                  <p className="print-section">{section.title}</p>
                  <ul>
                    {section.items.map((item) => (
                      <li key={item.id}>
                        {item.title}
                        {item.text ? ` — ${item.text}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </li>
          ),
        )}
      </ol>
    </section>
  );
}
export function PrintButton() {
  return (
    <Button
      type="button"
      variant="outline"
      className="no-print"
      onClick={() => window.print()}
    >
      <Printer size={18} aria-hidden="true" />
      Imprimir o guardar PDF
    </Button>
  );
}

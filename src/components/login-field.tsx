import { Check } from "lucide-react";
import { initials } from "@/lib/avatar";
import { Avatar } from "./avatar";

// A made-up Sunday: the initials are nobody's, and the owner chose them and their
// order. DESIGN-PANTALLAS «Tu lugar».
const PROGRAM = [
  { time: "19:00", name: "Bienvenida", people: ["UN"] },
  {
    time: "19:05",
    name: "Alabanza",
    people: ["ID", "OS", "PA", "RA"],
    you: true,
  },
  { time: "19:40", name: "Mensaje", people: ["SE"] },
  { time: "20:15", name: "Oración", people: ["RV", "IR"] },
];
const ORDER = PROGRAM.flatMap((block) => block.people);
// The eight team tones, mixed so that no two alike sit together. In ORDER.
const TONES = [3, 2, 4, 0, 6, 5, 1, 7];
const toneOf = (who: string) => TONES[ORDER.indexOf(who)];

// The left side of the login: a meeting whose team is complete but for one
// place, yours. Decoration only: the form never waits for it, and everything
// moves with CSS, so it also runs before the page hydrates.
export function LoginField({
  email,
  entering,
}: {
  email: string;
  /** The sign-in is on its way. A rejected one turns it off again. */
  entering: boolean;
}) {
  const letter = initials(email, "");
  return (
    <div
      className="login-field"
      data-state={entering ? "complete" : letter ? "typed" : "open"}
    >
      <p className="login-hero">Hay un lugar para vos.</p>
      <div className="login-meeting" aria-hidden="true">
        <div className="login-when">
          <span>
            Domingo <span className="login-hour">19:00</span>
          </span>
          <span className="login-count">
            {/* CSS counts up to 8 in front of this text. */}
            <span className="login-tally"> de 9 confirmados</span>
            <span className="login-full">
              <Check size={16} /> Equipo completo
            </span>
          </span>
        </div>
        <div className="login-program">
          {PROGRAM.map((block) => (
            <div key={block.time} className="login-block">
              <span className="login-time">{block.time}</span>
              <span
                className="login-node"
                data-team={toneOf(block.people[0])}
              />
              <strong>{block.name}</strong>
              <span className="login-people">
                {block.people.map((who) => (
                  <span
                    key={who}
                    className="login-seat"
                    style={{ "--n": ORDER.indexOf(who) } as React.CSSProperties}
                  >
                    <Avatar initials={who} size="sm" tone={toneOf(who)} />
                  </span>
                ))}
                {block.you && (
                  <span className="login-you">
                    <span
                      className="login-you-name"
                      data-letter={letter || undefined}
                    >
                      {letter || "Vos"}
                    </span>
                    <span className="login-you-ok">
                      <Check size={12} />
                    </span>
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

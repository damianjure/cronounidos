import type { PillIcon, PillTone } from "@/components/status-pill";

// One mapping from a state to its chip, so every screen says the same thing
// with the same color: yellow waits, red failed or cannot, green is done, and
// gray has no data. The color never goes alone: the label and the icon say it.
export type Chip = { tone: PillTone; icon: PillIcon; label: string };

export type AnswerStatus = "pending" | "confirmed" | "unavailable" | "unsure";

/** What a person answered to an assignment («Pendiente», «No puede»…). */
export function answerChip(status: AnswerStatus): Chip {
  switch (status) {
    case "confirmed":
      return { tone: "ok", icon: "check", label: "Confirmado" };
    case "unavailable":
      return { tone: "bad", icon: "x", label: "No puede" };
    case "unsure":
      return { tone: "warn", icon: "clock", label: "Aún no lo sé" };
    case "pending":
      return { tone: "warn", icon: "clock", label: "Pendiente" };
  }
}

/** A task or request that waits: red once its date passed. */
export function dueChip(overdue: boolean): Chip {
  return overdue
    ? { tone: "bad", icon: "alert", label: "Vencida" }
    : { tone: "warn", icon: "clock", label: "Pendiente" };
}

export type CoverageColor = "red" | "yellow" | "green" | "gray";

const COVERAGE_TONE: Record<CoverageColor, PillTone> = {
  red: "bad",
  yellow: "warn",
  green: "ok",
  gray: "neutral",
};

/** The percentage of a meeting, in the color the coverage rule gave it. */
export function coverageChip(percent: number, color: CoverageColor): Chip {
  return {
    tone: COVERAGE_TONE[color],
    icon: color === "green" ? "check" : color === "gray" ? "eye" : "alert",
    label: `${percent} %`,
  };
}

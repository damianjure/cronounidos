import {
  AlertTriangle,
  Check,
  Clock,
  Eye,
  ListChecks,
  Pencil,
  type LucideIcon,
} from "lucide-react";

export type PillTone = "ok" | "warn" | "bad" | "neutral";

const ICONS = {
  check: Check,
  clock: Clock,
  alert: AlertTriangle,
  task: ListChecks,
  edit: Pencil,
  eye: Eye,
} satisfies Record<string, LucideIcon>;

export type PillIcon = keyof typeof ICONS;

/** Estado con ícono y texto (lámina V2): el color nunca va solo. */
export function StatusPill({
  tone,
  icon,
  children,
}: {
  tone: PillTone;
  icon: PillIcon;
  children: React.ReactNode;
}) {
  const Icon = ICONS[icon];
  return (
    <span className="st" data-tone={tone}>
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
      {children}
    </span>
  );
}

/** Tono e ícono del asunto por prioridad (Crítico / Requerido / Tarea). */
export function issuePill(tag: string): { tone: PillTone; icon: PillIcon } {
  if (tag === "Crítico") return { tone: "bad", icon: "alert" };
  if (tag === "Requerido") return { tone: "warn", icon: "clock" };
  return { tone: "neutral", icon: "task" };
}

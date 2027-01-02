import { LinkTabs } from "@/components/ui/link-tabs";
import { Mail, UserCheck, UserRound, Users } from "lucide-react";
import type { PersonasView } from "@/lib/personas-tabs";

const ICONS = {
  personas: UserRound,
  equipos: Users,
  "por-aprobar": UserCheck,
  invitaciones: Mail,
} as const;

// The four tabs of «Personas y equipos». Plain links: the choice survives a
// reload and the form actions' redirects can land on the right tab.
export function PersonasTabs({
  tabs,
  current,
  pending,
}: {
  tabs: { key: PersonasView; label: string }[];
  current: PersonasView;
  pending: number | null;
}) {
  if (tabs.length < 2) return null;
  return (
    <LinkTabs
      label="Secciones de personas y equipos"
      className="section-tabs"
      current={current}
      tabs={tabs.map((tab) => {
        const Icon = ICONS[tab.key];
        return {
          key: tab.key,
          href: `/personas?view=${tab.key}`,
          loading: `Cargando ${tab.label}`,
          label: (
            <>
              <Icon size={18} aria-hidden="true" />
              {tab.label}
              {tab.key === "por-aprobar" && pending ? (
                <span className="personas-count">{pending}</span>
              ) : null}
            </>
          ),
        };
      })}
    />
  );
}

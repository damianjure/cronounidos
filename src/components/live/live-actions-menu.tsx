"use client";
import { useState } from "react";
import {
  ArrowLeftRight,
  FileText,
  LogOut,
  Mail,
  Monitor,
  Pause,
  RefreshCw,
  SkipForward,
  Undo2,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { topLayerHost } from "@/components/ui/confirm-dialog";
import type { LiveMenuAction } from "@/lib/live/menu";
import { MenuIcon } from "@/components/ui-icons";

const ITEMS: Record<LiveMenuAction, { label: string; icon: LucideIcon }> = {
  message: { label: "Enviar mensaje", icon: Mail },
  stage: { label: "Vista escenario", icon: Monitor },
  note: { label: "Ver indicación de la actividad", icon: FileText },
  handover: { label: "Ceder el control", icon: ArrowLeftRight },
  interrupt: { label: "Interrumpir reunión", icon: Pause },
  previous: { label: "Volver", icon: Undo2 },
  finish_block: { label: "Finalizar actividad sin avanzar", icon: SkipForward },
  release: { label: "Soltar el control", icon: LogOut },
  sync: { label: "Sincronizar ahora", icon: RefreshCw },
  close: { label: "Cerrar reunión", icon: XCircle },
};

// The ⋮ beside «Siguiente»: what is offered depends on the role (liveMenu).
export function LiveActionsMenu({
  everyone,
  leaders,
  more,
  previousName,
  disabled,
  onSelect,
}: {
  everyone: LiveMenuAction[];
  leaders: LiveMenuAction[];
  more: LiveMenuAction[];
  /** What «Volver» reopens, said in its label. */
  previousName?: string;
  /** Actions that need the network while offline. */
  disabled: (action: LiveMenuAction) => boolean;
  onSelect: (action: LiveMenuAction) => void;
}) {
  const [open, setOpen] = useState(false);
  // In the stage view the menu is drawn inside it, or it would stay behind.
  const [host, setHost] = useState<HTMLElement | null>(null);
  const item = (action: LiveMenuAction) => {
    const { label, icon: Icon } = ITEMS[action];
    return (
      <DropdownMenuItem
        key={action}
        className={action === "close" ? "menu-item-danger" : undefined}
        disabled={disabled(action)}
        onSelect={() => onSelect(action)}
      >
        <Icon size={20} aria-hidden="true" />
        {action === "previous" && previousName
          ? `${label} a «${previousName}»`
          : label}
      </DropdownMenuItem>
    );
  };
  // Closing is irreversible: it goes alone, below its own separator, in red.
  const closing = more.includes("close");
  const controlActions = more.filter((action) => action !== "close");
  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        if (next) setHost(topLayerHost());
        setOpen(next);
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="live-more-trigger"
          aria-label="Más acciones"
        >
          <MenuIcon />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" container={host}>
        {everyone.map(item)}
        {leaders.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Solo Coordinación y Admin</DropdownMenuLabel>
            {leaders.map(item)}
          </>
        )}
        {controlActions.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Control</DropdownMenuLabel>
            {controlActions.map(item)}
          </>
        )}
        {closing && (
          <>
            <DropdownMenuSeparator />
            {item("close")}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

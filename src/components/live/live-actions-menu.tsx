"use client";
import {
  ArrowLeftRight,
  EllipsisVertical,
  FileText,
  LogOut,
  Mail,
  Pause,
  RefreshCw,
  SkipForward,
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
import type { LiveMenuAction } from "@/lib/live/menu";

const ITEMS: Record<LiveMenuAction, { label: string; icon: LucideIcon }> = {
  message: { label: "Enviar mensaje", icon: Mail },
  note: { label: "Ver indicación del bloque", icon: FileText },
  handover: { label: "Ceder el control", icon: ArrowLeftRight },
  interrupt: { label: "Interrumpir jornada", icon: Pause },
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
  disabled,
  onSelect,
}: {
  everyone: LiveMenuAction[];
  leaders: LiveMenuAction[];
  more: LiveMenuAction[];
  /** Actions that need the network while offline. */
  disabled: (action: LiveMenuAction) => boolean;
  onSelect: (action: LiveMenuAction) => void;
}) {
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
        {label}
      </DropdownMenuItem>
    );
  };
  // Closing is irreversible: it goes alone, below its own separator, in red.
  const closing = more.includes("close");
  const controlActions = more.filter((action) => action !== "close");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="live-more-trigger"
          aria-label="Más acciones"
        >
          <EllipsisVertical size={24} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start">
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

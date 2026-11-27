import {
  CalendarDays,
  ClipboardList,
  History,
  House,
  LayoutList,
  Library,
  Radio,
  ShieldCheck,
  StickyNote,
  UserCheck,
  UserRound,
  Users,
} from "lucide-react";
import type { NavKey } from "@/lib/nav";

// One icon per destination, shared by the sidebar, the bottom bar and «Más».
export const navIcons: Record<NavKey, typeof House> = {
  inicio: House,
  respuestas: UserCheck,
  miArea: ClipboardList,
  equipo: ClipboardList,
  enVivo: Radio,
  cronograma: LayoutList,
  calendario: CalendarDays,
  recursos: Library,
  notas: StickyNote,
  pedidos: StickyNote,

  personas: Users,
  historial: History,
  administracion: ShieldCheck,
  cuenta: UserRound,
};

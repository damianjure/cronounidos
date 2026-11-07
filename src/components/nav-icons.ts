import {
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Grid3x3,
  House,
  Inbox,
  LayoutList,
  ListMusic,
  MessageSquare,
  Music2,
  Radio,
  Settings,
  UserCheck,
  UserCog,
  Users,
} from "lucide-react";
import type { NavKey } from "@/lib/nav";

// One icon per destination, shared by the sidebar, the bottom bar and «Más».
export const navIcons: Record<NavKey, typeof House> = {
  inicio: House,
  miArea: ClipboardList,
  enVivo: Radio,
  proxima: CalendarClock,
  cronograma: LayoutList,
  calendario: CalendarDays,
  cobertura: Grid3x3,
  personas: Users,
  confirmaciones: UserCheck,
  canciones: Music2,
  repertorio: ListMusic,
  pedidos: Inbox,
  disponibilidad: CalendarCheck,
  feedback: MessageSquare,
  administracion: UserCog,
  configuracion: Settings,
};

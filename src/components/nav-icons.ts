import {
  CalendarDays,
  ClipboardList,
  History,
  House,
  Inbox,
  LayoutList,
  Library,
  Radio,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import type { NavKey } from "@/lib/nav";

// One icon per destination, shared by the sidebar, the bottom bar and «Más».
export const navIcons: Record<NavKey, typeof House> = {
  inicio: House,
  bandeja: Inbox,
  miArea: ClipboardList,
  equipo: ClipboardList,
  enVivo: Radio,
  cronograma: LayoutList,
  calendario: CalendarDays,
  recursos: Library,
  personas: Users,
  historial: History,
  administracion: ShieldCheck,
  cuenta: UserRound,
};

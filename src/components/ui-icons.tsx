import { Ellipsis, Equal, Menu, type LucideProps } from "lucide-react";

// The glyphs the whole app uses for «more options», «navigation» and «move». Change them
// here and every screen follows (DESIGN.md › Íconos de menú y de mover).
export const MENU_ICON_SIZE = 18;
export const MOVE_ICON_SIZE = 22;

/** «More options»: three horizontal dots. */
export function MenuIcon(props: LucideProps) {
  return <Ellipsis size={MENU_ICON_SIZE} aria-hidden="true" {...props} />;
}

/** Navigation («Más»): the three lines, never used for item options. */
export function NavMenuIcon(props: LucideProps) {
  return <Menu size={MENU_ICON_SIZE} aria-hidden="true" {...props} />;
}

/** «Move / reorder»: two lines. */
export function MoveIcon(props: LucideProps) {
  return <Equal size={MOVE_ICON_SIZE} aria-hidden="true" {...props} />;
}

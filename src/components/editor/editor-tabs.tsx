import Link from "next/link";

// Fixed sections of one meeting. Editing is always the current one here:
// Puestos and En vivo are pages of their own.
export function EditorTabs({ id }: { id: string }) {
  return (
    <nav className="editor-tabs" aria-label="Secciones de la reunión">
      <Link aria-current="page" href={`/cronograma/${id}`}>
        Actividades
      </Link>
      <Link href={`/cronograma/${id}/puestos`}>Puestos</Link>
      <Link href={`/en-vivo/${id}`}>En vivo</Link>
    </nav>
  );
}

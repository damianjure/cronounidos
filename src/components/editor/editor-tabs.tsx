import Link from "next/link";

// Fixed sections of one meeting; each is a page of its own.
export function EditorTabs({
  id,
  current = "actividades",
}: {
  id: string;
  current?: "actividades" | "puestos" | "participantes";
}) {
  return (
    <nav className="editor-tabs" aria-label="Secciones de la reunión">
      <Link
        aria-current={current === "actividades" ? "page" : undefined}
        href={`/cronograma/${id}`}
      >
        Actividades
      </Link>
      <Link
        aria-current={current === "puestos" ? "page" : undefined}
        href={`/cronograma/${id}/puestos`}
      >
        Puestos
      </Link>
      {current === "participantes" && (
        <Link aria-current="page" href={`/cronograma/${id}/participantes`}>
          Participantes
        </Link>
      )}
      <Link href={`/en-vivo/${id}`}>En vivo</Link>
    </nav>
  );
}

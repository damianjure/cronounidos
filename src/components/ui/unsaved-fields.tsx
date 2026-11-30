"use client";
import { useEffect, useRef, useState } from "react";
import { useUnsavedChanges } from "@/components/editor/use-unsaved-changes";

type Labels = { title?: string; description?: string; confirmLabel?: string };

/** Mounts the real guard only after someone typed: nothing to warn before that. */
function Guard({ labels }: { labels: Labels }) {
  return <>{useUnsavedChanges(true, labels)}</>;
}

/**
 * Aviso de cambios sin guardar para un formulario cualquiera (Bloque B: donde se
 * pierde texto). Se coloca DENTRO del formulario: al montar encuentra su form, se
 * marca sucio cuando alguien escribe o elige algo, y se limpia al enviarlo. Sirve
 * igual en formularios de servidor (notas, material) y de cliente.
 */
export function UnsavedFields({
  title = "¿Salir sin guardar?",
  description = "Lo que escribiste se pierde si salís ahora.",
  confirmLabel = "Salir sin guardar",
}: Labels) {
  const ref = useRef<HTMLSpanElement>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const typed = () => setDirty(true);
    const saved = () => setDirty(false);
    form.addEventListener("input", typed);
    form.addEventListener("change", typed);
    form.addEventListener("submit", saved);
    return () => {
      form.removeEventListener("input", typed);
      form.removeEventListener("change", typed);
      form.removeEventListener("submit", saved);
    };
  }, []);
  return (
    <span ref={ref} hidden>
      {dirty && <Guard labels={{ title, description, confirmLabel }} />}
    </span>
  );
}

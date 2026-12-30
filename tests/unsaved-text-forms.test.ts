import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Bloque B (decisión del propietario, 30/11/2026): el aviso de «cambios sin
// guardar» va en los formularios donde se pierde texto escrito, no en los de un
// solo botón. Es un test vigía: si alguien saca el aviso de uno de estos
// formularios, el recorrido del celular volvería a perder lo escrito en silencio.
const FORMS: [string, string][] = [
  ["src/components/profile-form.tsx", "los datos de la persona"],
  ["src/components/change-password-form.tsx", "la contraseña"],
  ["src/components/songs/lyrics-form.tsx", "la letra de una canción"],
  ["src/components/songs/song-chords-form.tsx", "los acordes"],
  [
    "src/app/(interno)/material/[id]/page.tsx",
    "la nota y el enlace de material",
  ],
  ["src/app/(interno)/notas/[id]/page.tsx", "la respuesta de una nota"],
  ["src/components/team-request-form.tsx", "un pedido de equipos"],
  ["src/components/cross-team-request.tsx", "un pedido a otro equipo"],
];

it.each(FORMS)("%s avisa al salir sin guardar (%s)", (file) => {
  expect(readFileSync(file, "utf8")).toContain("<UnsavedFields");
});

it("el aviso no aparece en formularios que solo aprietan un botón", () => {
  // «Marcar como preparado» y «Archivar» no tienen texto que perder.
  const material = readFileSync(
    "src/app/(interno)/material/[id]/page.tsx",
    "utf8",
  );
  const prepared = material.slice(
    material.indexOf("<form action={markPrepared}>"),
  );
  expect(prepared.slice(0, 400)).not.toContain("<UnsavedFields");
});

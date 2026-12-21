/** What «Formaciones» and «Equipo listo» say when something is refused. */
export const formationErrors: Record<string, string> = {
  "formacion-nombre": "Poné un nombre de 1 a 60 letras.",
  "formacion-vacia": "Marcá al menos una persona.",
  "formacion-grande": "Una formación admite hasta 40 personas.",
  "formacion-existe": "Ya tenés una formación con ese nombre en el equipo.",
  "formacion-invalida":
    "Revisá las personas y sus funciones: alguna no es del equipo.",
  permiso: "Solo el Responsable del equipo puede cambiar las formaciones.",
  cerrada: "La reunión ya está cerrada.",
  guardar:
    "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
};

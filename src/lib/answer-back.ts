/** Where an invitation answer returns: the screen it was answered from. */
export function answerBack(data: FormData) {
  return data.get("volver") === "avisos"
    ? "/respuestas?tab=confirmar&"
    : "/inicio?";
}

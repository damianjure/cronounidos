/** Where an invitation answer returns: the screen it was answered from. */
export function answerBack(data: FormData) {
  return data.get("volver") === "avisos"
    ? "/bandeja?tab=responder&"
    : "/inicio?";
}

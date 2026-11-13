// Copia la letra completa al portapapeles. Devuelve true solo cuando el
// navegador confirmó la copia: el aviso «Letra copiada» depende de eso.
export async function copyLyrics(
  clipboard: { writeText: (text: string) => Promise<void> } | undefined,
  lyrics: string,
): Promise<boolean> {
  if (!clipboard || lyrics.trim() === "") return false;
  try {
    await clipboard.writeText(lyrics);
    return true;
  } catch {
    return false;
  }
}

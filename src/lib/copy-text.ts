// Copia un texto al portapapeles. Devuelve true solo cuando el
// navegador confirmó la copia: el aviso de copiado depende de eso.
export async function copyText(
  clipboard: { writeText: (text: string) => Promise<void> } | undefined,
  text: string,
): Promise<boolean> {
  if (!clipboard || text.trim() === "") return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

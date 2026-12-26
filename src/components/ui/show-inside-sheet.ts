/**
 * Opens a modal dialog that may sit inside a sheet. A dialog inside a closed
 * sheet is not drawn but still blocks the whole page, so the sheet goes first.
 */
export function showInsideSheet(dialog: HTMLDialogElement) {
  const sheet = dialog.parentElement?.closest("dialog");
  if (sheet && !sheet.open) sheet.showModal();
  if (!dialog.open) dialog.showModal();
}

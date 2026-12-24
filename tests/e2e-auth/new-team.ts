import { expect, type Page } from "@playwright/test";

// «Equipo nuevo» from Personas y equipos › Equipos, without roles or people:
// the sheet closes on the new team.
export async function createTeamOnly(page: Page, name: string) {
  await page.getByRole("button", { name: "Equipo nuevo", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Equipo nuevo", exact: true });
  await sheet.getByLabel("Nombre", { exact: true }).fill(name);
  await sheet
    .getByRole("button", { name: "Crear sin personas", exact: true })
    .click();
  await expect(page).toHaveURL(/view=equipos&team=/);
  await expect(
    page.getByRole("region", { name: `Equipo ${name}`, exact: true }),
  ).toBeVisible();
}

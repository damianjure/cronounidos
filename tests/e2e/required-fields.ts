import { expect, type Page } from "../helpers/local-browser";
// Every visible required control shows the asterisk in its label, and its form
// carries the legend that explains it. Returns how many controls were checked.
export async function expectRequiredMarked(page: Page) {
  const problems = await page.evaluate(() => {
    const out: string[] = [];
    const controls = [
      ...document.querySelectorAll<HTMLInputElement>(
        "input[required], select[required], textarea[required]",
      ),
    ].filter((c) => c.type !== "hidden" && c.getClientRects().length > 0);
    for (const control of controls) {
      const name =
        control.getAttribute("aria-label") ?? control.name ?? control.id;
      const labels = [...(control.labels ?? [])];
      // A radio group carries the mark once, in its fieldset legend.
      const legend =
        control.type === "radio"
          ? control.closest("fieldset")?.querySelector("legend")
          : null;
      if (
        !labels.some((l) => l.querySelector(".required-mark")) &&
        !legend?.querySelector(".required-mark")
      )
        out.push(`sin asterisco: ${name}`);
      // A lone confirmation checkbox needs the mark, not the form legend.
      if (
        control.type !== "checkbox" &&
        !control.form?.querySelector(".required-legend")
      )
        out.push(`sin leyenda: ${name}`);
    }
    return { out, count: controls.length };
  });
  expect(problems.out).toEqual([]);
  return problems.count;
}

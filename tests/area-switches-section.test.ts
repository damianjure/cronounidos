import { expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { AreaSwitchesSection } from "../src/components/area-switches";
import { areaSwitchNames } from "../src/lib/area-switches";

const team = "30000000-0000-4000-8000-000000000001";
const rows = areaSwitchNames.map((s) => ({
  switch: s,
  enabled: s === "read_people",
}));
const html = async (props: { canEdit: boolean }) => {
  const { prelude } = await prerender(
    AreaSwitchesSection({
      teamId: team,
      areaName: "Música",
      rows,
      action: async () => {},
      ...props,
    }),
  );
  const out: string[] = [];
  const reader = prelude.getReader();
  for (;;) {
    const r = await reader.read();
    if (r.done) break;
    out.push(new TextDecoder().decode(r.value));
  }
  return out.join("");
};

it("lists the six switches with labelled checkboxes and their state", async () => {
  const out = await html({ canEdit: true });
  expect(out).toContain("Interruptores del área");
  for (const s of areaSwitchNames) expect(out).toContain(`name="${s}"`);
  expect(out.match(/type="checkbox"/g)).toHaveLength(6);
  expect(out).toMatch(/name="read_people"[^>]*checked/);
  expect(out).not.toMatch(/name="operate_live"[^>]*checked/);
  expect(out).toContain("Guardar interruptores");
  expect(out).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
});

it("shows a read-only view with a clear message when the person cannot edit", async () => {
  const out = await html({ canEdit: false });
  expect(out).toContain("Solo Admin o la persona responsable de esta área");
  expect(out).not.toContain("Guardar interruptores");
  expect(out.match(/disabled/g)?.length).toBeGreaterThanOrEqual(6);
});

import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { livePendingChanges } from "@/lib/live/model";
import { pendingChangesView } from "@/lib/live/pending-changes";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/live-actions", () => ({
  sendLiveChanges: vi.fn(),
}));
import { LiveChangesPanel } from "@/components/live/live-changes-panel";

const rev = "70000000-0000-4000-8000-000000000001";
const summary = (over: Record<string, unknown> = {}) => ({
  added: [],
  removed: [],
  changed: [],
  reordered: false,
  currentChanged: false,
  currentRemoved: false,
  ...over,
});
const pending = (
  over: Record<string, unknown> = {},
  sum: Record<string, unknown> = {},
) =>
  livePendingChanges.parse({
    pending: true,
    revisionId: rev,
    sentAt: "2029-10-01T13:00:00.000Z",
    sentByName: "Ana",
    isController: true,
    summary: summary(sum),
    ...over,
  });

it("E15 T7: sin cambios pendientes no se muestra nada", () => {
  const none = livePendingChanges.parse({ pending: false });
  expect(pendingChangesView(none, "running").show).toBe(false);
  expect(pendingChangesView(null, "running").show).toBe(false);
});

it("E15 T7: aviso discreto, resumen agrupado y quien controla puede aplicar", () => {
  const v = pendingChangesView(
    pending(
      {},
      { added: ["Canto"], changed: ["Mensaje"], removed: ["Cierre"] },
    ),
    "running",
  );
  expect(v.show).toBe(true);
  expect(v.notice).toBe("Hay cambios del programa pendientes de aplicar");
  expect(v.lines).toEqual([
    "Se agregan: Canto",
    "Se quitan: Cierre",
    "Cambian: Mensaje",
  ]);
  expect(v.canApply).toBe(true);
  expect(v.currentQuestion).toBe("none");
});

it("E15 T7: quien no controla no puede aplicar; interrumpida se aplica al reanudar", () => {
  const other = pendingChangesView(
    pending({ isController: false }, { changed: ["Mensaje"] }),
    "running",
  );
  expect(other.canApply).toBe(false);
  expect(other.blocked).toMatch(/quien controla/i);
  const stopped = pendingChangesView(
    pending({}, { changed: ["x"] }),
    "interrupted",
  );
  expect(stopped.canApply).toBe(false);
  expect(stopped.blocked).toMatch(/reanud/i);
});

it("E15 T7: los cambios de la actividad en curso se preguntan por separado", () => {
  expect(
    pendingChangesView(
      pending({}, { changed: ["Mensaje"], currentChanged: true }),
      "running",
    ).currentQuestion,
  ).toBe("changed");
  expect(
    pendingChangesView(
      pending({}, { removed: ["Mensaje"], currentRemoved: true }),
      "running",
    ).currentQuestion,
  ).toBe("removed");
  expect(
    pendingChangesView(pending({}, { reordered: true }), "running").lines,
  ).toEqual(["Cambia el orden de las actividades"]);
});

const panel = (props: Record<string, unknown>) =>
  renderToStaticMarkup(
    h(LiveChangesPanel, {
      meetingId: "70000000-0000-4000-8000-0000000000aa",
      liveStatus: "running",
      canSend: true,
      initial: livePendingChanges.parse({ pending: false }),
      history: [],
      ...props,
    } as never),
  );

it("E15 T7: el editor ofrece «Enviar cambios al vivo» solo a quien puede enviar", () => {
  expect(panel({})).toContain("Enviar cambios al vivo");
  expect(panel({ canSend: false })).toBe("");
});

it("E15 T7: quien envió ve «Enviados» y «Se ven cuando quien controla los aplique» y el historial", () => {
  const html = panel({
    initial: pending({}, { changed: ["Mensaje"] }),
    history: [
      {
        kind: "sent",
        at: "2029-10-01T13:00:00.000Z",
        byName: "Ana",
        includeCurrent: null,
        summary: summary({ changed: ["Mensaje"] }),
      },
    ],
  });
  expect(html).toContain("Enviados");
  expect(html).toContain("Se ven cuando quien controla los aplique");
  expect(html).toContain("Historial de cambios al vivo");
  expect(html).toContain("Ana");
});

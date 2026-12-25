// The module mocks the editor flow tests share. Import it before anything that
// loads the editor: vi.mock is hoisted within this file and applies from then on.
import { vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("./editor-harness")).reactHooks,
}));
vi.mock("next/link", async () =>
  (await import("./editor-harness")).mocks.link(),
);
vi.mock("next/navigation", async () =>
  (await import("./editor-harness")).mocks.navigation(),
);
vi.mock("sonner", async () =>
  (await import("./editor-harness")).mocks.sonner(),
);
vi.mock("@/components/use-mobile-layout", async () =>
  (await import("./editor-harness")).mocks.mobileLayout(),
);
vi.mock("@/lib/worship/context", async () =>
  (await import("./editor-harness")).mocks.worship(),
);
vi.mock("@/app/(interno)/cronograma/actions", async () =>
  (await import("./editor-harness")).mocks.actions(),
);
vi.mock("@/app/(interno)/cronograma/catalogos/actions", async () =>
  (await import("./editor-harness")).mocks.catalogActions(),
);
vi.mock("@/app/(interno)/cronograma/contenidos/actions", async () =>
  (await import("./editor-harness")).mocks.contentActions(),
);
vi.mock("@/components/ui/confirm-dialog", async () =>
  (await import("./editor-harness")).mocks.confirmDialog(),
);
vi.mock("@/components/ui/reason-dialog", async () =>
  (await import("./editor-harness")).mocks.reasonDialog(),
);
vi.mock("@/components/editor/use-unsaved-changes", async () =>
  (await import("./editor-harness")).mocks.unsavedChanges(),
);
vi.mock("@/components/editor/use-editor-backup", async () =>
  (await import("./editor-harness")).mocks.editorBackup(),
);
vi.mock("@/components/ui/detail-sheet", async (original) =>
  (await import("./editor-harness")).mocks.detailStack(original),
);
vi.mock("@dnd-kit/core", async () =>
  (await import("./editor-harness")).mocks.dndCore(),
);

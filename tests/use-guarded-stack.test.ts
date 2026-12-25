import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  canClose: (() => true) as () => boolean,
  close: vi.fn(),
  confirm: vi.fn(),
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: (current: unknown) => ({ current }),
  useEffect: (run: () => void) => run(),
}));
vi.mock("@/components/ui/confirm-dialog", () => ({
  useConfirm: () => [null, m.confirm],
}));
vi.mock("@/components/ui/detail-sheet", () => ({
  useDetailStack: (canClose: () => boolean) => {
    m.canClose = canClose;
    return { close: m.close, push: vi.fn(), openRoot: vi.fn() };
  },
}));
import { useGuardedStack } from "@/components/ui/use-guarded-stack";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("window", { addEventListener: vi.fn() });
});

// The state «busy» and «unsaved» of the last render is still there when a save
// closes its own sheet.
it("a finished save closes the sheet without asking", () => {
  const sheet = useGuardedStack(() => true, { busy: true });
  const after = vi.fn();
  sheet.close(after);
  expect(m.close).toHaveBeenCalledWith(after);
  expect(m.canClose()).toBe(true);
});

it("system Back is held while saving or with something typed", () => {
  useGuardedStack(() => false, { busy: true });
  expect(m.canClose()).toBe(false);
  useGuardedStack(() => true);
  expect(m.canClose()).toBe(false);
  useGuardedStack(() => false);
  expect(m.canClose()).toBe(true);
});

it("leaving asks, and only closes when the person chose to lose it", async () => {
  const sheet = useGuardedStack(() => true);
  m.confirm.mockResolvedValueOnce(false);
  await sheet.leave();
  expect(m.close).not.toHaveBeenCalled();
  m.confirm.mockResolvedValueOnce(true);
  await sheet.leave();
  expect(m.close).toHaveBeenCalledTimes(1);
  expect(m.canClose()).toBe(true);
});

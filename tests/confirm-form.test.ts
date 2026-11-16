import { describe, expect, it, vi } from "vitest";
import { createConfirmSubmit } from "../src/lib/confirm-submit";

// The form calls this handler on every submit. The first submit is held back
// until the person answers; only a yes sends the same form again once.
function fakeSubmit(submitter?: object) {
  const form = { requestSubmit: vi.fn() };
  const event = {
    preventDefault: vi.fn(),
    currentTarget: form,
    nativeEvent: { submitter },
  };
  return { form, event };
}

describe("createConfirmSubmit", () => {
  it("cancelar no envía el formulario", async () => {
    const confirm = vi.fn().mockResolvedValue(false);
    const onSubmit = createConfirmSubmit(confirm, {
      title: "¿Eliminar?",
      confirmLabel: "Eliminar",
    });
    const { form, event } = fakeSubmit();
    await onSubmit(event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(confirm).toHaveBeenCalledWith({
      cancelLabel: "Cancelar",
      title: "¿Eliminar?",
      confirmLabel: "Eliminar",
    });
    expect(form.requestSubmit).not.toHaveBeenCalled();
  });

  it("confirmar envía una sola vez y conserva el botón que lo disparó", async () => {
    const confirm = vi.fn().mockResolvedValue(true);
    const onSubmit = createConfirmSubmit(confirm, {
      title: "¿Eliminar?",
      confirmLabel: "Eliminar",
    });
    const submitter = { name: "boton" };
    const { form, event } = fakeSubmit(submitter);
    // requestSubmit dispatches a second submit synchronously; it must pass.
    const resubmit = fakeSubmit(submitter);
    form.requestSubmit.mockImplementation(() => {
      void onSubmit({ ...resubmit.event, currentTarget: form });
    });
    await onSubmit(event);
    expect(form.requestSubmit).toHaveBeenCalledOnce();
    expect(form.requestSubmit).toHaveBeenCalledWith(submitter);
    expect(resubmit.event.preventDefault).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledOnce();
  });

  it("si el navegador no envía (validación), el próximo intento vuelve a preguntar", async () => {
    const confirm = vi.fn().mockResolvedValue(true);
    const onSubmit = createConfirmSubmit(confirm, {
      title: "¿Eliminar?",
      confirmLabel: "Eliminar",
    });
    const first = fakeSubmit();
    await onSubmit(first.event);
    const second = fakeSubmit();
    await onSubmit(second.event);
    expect(second.event.preventDefault).toHaveBeenCalledOnce();
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("respeta un texto propio para cancelar", async () => {
    const confirm = vi.fn().mockResolvedValue(false);
    const onSubmit = createConfirmSubmit(confirm, {
      title: "¿Quitar?",
      confirmLabel: "Quitar",
      cancelLabel: "Volver",
    });
    await onSubmit(fakeSubmit().event);
    expect(confirm.mock.calls[0][0].cancelLabel).toBe("Volver");
  });
});

describe("createConfirmSubmit marca confirmed (T1)", () => {
  it("pone confirmed=1 solo mientras se reenvía y lo limpia después; cancelar no lo marca", async () => {
    const mark = vi.fn();
    const yes = createConfirmSubmit(
      vi.fn().mockResolvedValue(true),
      { title: "¿Eliminar?", confirmLabel: "Eliminar" },
      mark,
    );
    const { form, event } = fakeSubmit();
    const seen: string[] = [];
    form.requestSubmit.mockImplementation(() => {
      seen.push(String(mark.mock.calls.at(-1)?.[1]));
    });
    await yes(event);
    expect(seen).toEqual(["1"]);
    expect(mark.mock.calls.map((c) => c[1])).toEqual(["1", ""]);

    const no = createConfirmSubmit(
      vi.fn().mockResolvedValue(false),
      { title: "¿Eliminar?", confirmLabel: "Eliminar" },
      mark,
    );
    mark.mockClear();
    await no(fakeSubmit().event);
    expect(mark).not.toHaveBeenCalled();
  });
});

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

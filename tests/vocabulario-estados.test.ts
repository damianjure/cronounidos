import { describe, expect, it } from "vitest";
import { statusText } from "@/lib/calendar/ics";
import { confirmationLabels } from "@/lib/confirmations/model";
import { STATUS_LABEL } from "@/lib/program/participants";
import { STATE_LABEL } from "@/lib/staffing/people-matrix";
import { answerChip } from "@/lib/status-chip";

// Vocabulario de estados de una asignación (decisión del 02/12/2026): un
// estado, un nombre, en toda la app. La disponibilidad por fecha («No
// disponible», «Sin responder») es otro concepto y no entra acá.
const canonical = {
  confirmed: "Confirmado",
  pending: "Pendiente",
  unavailable: "No puede",
} as const;

describe("estados de una asignación", () => {
  it.each(Object.entries(canonical))(
    "%s se llama «%s» en todas partes",
    (key, label) => {
      const k = key as keyof typeof canonical;
      expect(confirmationLabels[k]).toBe(label);
      expect(STATUS_LABEL[k]).toBe(label);
      expect(STATE_LABEL[k]).toBe(label);
      expect(answerChip(k).label).toBe(label);
      expect(statusText[k]).toBe(label);
    },
  );
});

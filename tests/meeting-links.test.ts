import { expect, it } from "vitest";
import { calendarLink, directionsLink } from "@/lib/agenda/meeting-links";

it("«Cómo llegar» abre el mapa con la dirección, y no existe sin dirección", () => {
  expect(directionsLink("Av. Siempre Viva 742, Springfield")).toBe(
    "https://www.google.com/maps/search/?api=1&query=Av.%20Siempre%20Viva%20742%2C%20Springfield",
  );
  expect(directionsLink("   ")).toBeNull();
  expect(directionsLink(null)).toBeNull();
});

it("«Agendar» arma el evento con inicio y fin en UTC, título y lugar", () => {
  const url = new URL(
    calendarLink({
      startsAt: "2026-12-06T13:00:00Z",
      durationSeconds: 5400,
      title: "Unidos para Servir",
      address: "Av. Siempre Viva 742",
    }),
  );
  expect(url.origin + url.pathname).toBe(
    "https://calendar.google.com/calendar/render",
  );
  expect(url.searchParams.get("action")).toBe("TEMPLATE");
  expect(url.searchParams.get("text")).toBe("Unidos para Servir");
  expect(url.searchParams.get("dates")).toBe(
    "20261206T130000Z/20261206T143000Z",
  );
  expect(url.searchParams.get("location")).toBe("Av. Siempre Viva 742");
});

it("«Agendar» no manda lugar si no hay dirección", () => {
  const url = new URL(
    calendarLink({
      startsAt: "2026-12-06T13:00:00Z",
      durationSeconds: 3600,
      title: "Reunión",
      address: null,
    }),
  );
  expect(url.searchParams.has("location")).toBe(false);
});

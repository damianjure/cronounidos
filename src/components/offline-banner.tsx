"use client";
import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useReachability } from "@/lib/connectivity";

const STAMP_KEY = "cronounidos:last-online";

const subscribe = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};

const readStamp = () => {
  try {
    return window.localStorage.getItem(STAMP_KEY);
  } catch {
    return null;
  }
};
const writeStamp = () => {
  try {
    window.localStorage.setItem(STAMP_KEY, String(Date.now()));
  } catch {
    // Without storage the banner just omits the time.
  }
};

/** «hoy 18:40», or the date when the copy is from another day. */
export function formatCopyTime(stamp: number, now = Date.now()) {
  const date = new Date(stamp);
  const clock = date.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  if (date.toDateString() === new Date(now).toDateString())
    return `hoy ${clock}`;
  return `${date.toLocaleDateString("es-AR", { day: "numeric", month: "numeric" })} ${clock}`;
}

export function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const reachable = useReachability() === "reachable";
  // En vivo draws its own, single amber notice with «Reintentar conexión».
  const inLive = /^\/en-vivo\//.test(usePathname() ?? "");
  const raw = useSyncExternalStore(subscribe, readStamp, () => null);
  const stamp = raw ? Number(raw) : null;
  // The last moment the app was seen online is the age of the copy on screen.
  const connected = online && reachable;
  useEffect(() => {
    if (connected) writeStamp();
  }, [connected]);
  useEffect(() => {
    if (!connected) return;
    const refresh = window.setInterval(writeStamp, 60_000);
    return () => window.clearInterval(refresh);
  }, [connected]);
  if (connected || inLive) return null;
  return (
    <p className="offline-banner" role="status">
      <strong>
        {online ? "Sin conexión con el servidor." : "Sin conexión."}
      </strong>{" "}
      Ves la última copia guardada
      {stamp && Number.isFinite(stamp) ? `, de ${formatCopyTime(stamp)}` : ""}.
    </p>
  );
}

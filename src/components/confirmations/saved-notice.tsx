"use client";
import { useEffect, useState } from "react";
// Keep the server-rendered person visible after a successful response, but make
// the transient marker disappear on the next reload or filter navigation.
export function SavedNotice() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("ok");
    url.searchParams.delete("guardada");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
    const timer = window.setTimeout(() => setVisible(false), 8000);
    return () => window.clearTimeout(timer);
  }, []);
  return visible ? (
    <p className="notice" role="status">
      Respuesta guardada en esta tarjeta.
    </p>
  ) : null;
}

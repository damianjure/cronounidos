"use client";
import { clearDirectorySearch } from "@/components/directory/use-directory-search";
import { ownsAppCache } from "@/lib/app-path";
import { sweepDrafts } from "@/lib/form-draft";
import { revokeOfflineIdentity } from "@/lib/offline/identity";
import { deleteOfflineDatabase } from "@/lib/offline/store";
import { useEffect, useState } from "react";
import Link from "next/link";
export default function LogoutCleanup() {
  const [status, setStatus] = useState<"cleaning" | "ready" | "failed">(
    "cleaning",
  );
  useEffect(() => {
    async function clear() {
      try {
        clearDirectorySearch();
      } catch {
        /* Storage can be disabled; cache cleanup must still run. */
      }
      try {
        revokeOfflineIdentity();
      } catch {
        /* Cookie gate still fails closed when storage is denied. */
      }
      try {
        sweepDrafts(sessionStorage);
      } catch {
        /* Storage can be disabled: there is no draft to leave behind. */
      }
      // The read-only offline copy must not outlive the session.
      const deleted = await deleteOfflineDatabase();
      if ("caches" in window) {
        await Promise.all(
          (await caches.keys())
            .filter(ownsAppCache)
            .map((k) => caches.delete(k)),
        );
      }
      navigator.serviceWorker?.controller?.postMessage("LOGOUT");
      setStatus(deleted ? "ready" : "failed");
    }
    clear().catch(() => setStatus("failed"));
  }, []);
  return (
    <section className="panel empty">
      <h1>Sesión cerrada</h1>
      <p className="muted">
        {status === "ready"
          ? "Podés volver a ingresar o consultar la agenda pública."
          : status === "failed"
            ? "La sesión se cerró, pero no pudimos confirmar el borrado de la copia local. Cerrá otras pestañas de Crono y reintentá antes de compartir este dispositivo."
            : "Limpiando cachés del dispositivo…"}
      </p>
      {status === "failed" && (
        <button
          className="button button-outline"
          onClick={() => window.location.reload()}
        >
          Reintentar limpieza
        </button>
      )}
      <Link href="/ingresar" className="button button-primary">
        Ingresar
      </Link>
      <Link href="/" className="button button-outline">
        Volver a la agenda
      </Link>
    </section>
  );
}

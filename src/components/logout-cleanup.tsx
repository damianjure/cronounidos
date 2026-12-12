"use client";
import { clearDirectorySearch } from "@/components/directory/use-directory-search";
import { ownsAppCache } from "@/lib/app-path";
import { sweepDrafts } from "@/lib/form-draft";
import { revokeOfflineIdentity } from "@/lib/offline/identity";
import { deleteOfflineDatabase } from "@/lib/offline/store";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, LogOut, TriangleAlert } from "lucide-react";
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
  const failed = status === "failed";
  const Icon = failed ? TriangleAlert : status === "ready" ? Check : LogOut;
  return (
    <section className="panel auth-form auth-exit">
      <span className="empty-icon" aria-hidden="true">
        <Icon size={28} />
      </span>
      <h1>Sesión cerrada</h1>
      <p className="muted" role={failed ? "alert" : "status"}>
        {status === "ready"
          ? "Borramos la copia guardada en este dispositivo."
          : failed
            ? "No pudimos borrar la copia local. Cerrá otras pestañas de Crono y reintentá."
            : "Borrando los datos de este dispositivo…"}
      </p>
      {failed && (
        <button
          className="button button-primary"
          onClick={() => window.location.reload()}
        >
          Reintentar limpieza
        </button>
      )}
      <Link
        href="/ingresar"
        className={`button ${failed ? "button-outline" : "button-primary"}`}
      >
        Ingresar
      </Link>
      <Link href="/" className="button button-outline">
        Ver agenda pública
      </Link>
    </section>
  );
}

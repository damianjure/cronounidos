"use client";
import { useRef } from "react";
import { signOut } from "@/app/auth/actions";
import { revokeOfflineIdentity } from "@/lib/offline/identity";
import { useConfirm } from "@/components/ui/confirm-dialog";

/** Same words wherever the person signs out (Más, Mi cuenta, menú). */
export const LOGOUT_CONFIRM = {
  title: "¿Cerrar sesión?",
  description:
    "Se borran los datos guardados en este dispositivo. Para volver, ingresás de nuevo.",
  confirmLabel: "Cerrar sesión",
  destructive: true,
} as const;

export function LogoutForm({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [dialog, confirm] = useConfirm();
  // The second submit (after «Cerrar sesión» in the dialog) goes straight through.
  const confirmed = useRef(false);
  return (
    <>
      <form
        action={signOut}
        className={className}
        onSubmit={(event) => {
          const form = event.currentTarget;
          if (!confirmed.current) {
            event.preventDefault();
            void confirm(LOGOUT_CONFIRM).then((yes) => {
              if (!yes) return;
              confirmed.current = true;
              form.requestSubmit();
            });
            return;
          }
          // Revoke before the server round trip, including other tabs and in-flight syncs.
          try {
            revokeOfflineIdentity();
          } catch {
            /* Storage denied: server also clears the cookie. */
          }
        }}
      >
        {children}
      </form>
      {dialog}
    </>
  );
}

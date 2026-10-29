"use client";
import { signOut } from "@/app/auth/actions";
import { revokeOfflineIdentity } from "@/lib/offline/identity";
export function LogoutForm({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <form
      action={signOut}
      className={className}
      onSubmit={() => {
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
  );
}

import "server-only";
import { notFound, redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";

export async function requireDemoSession() {
  const access = await accessContext();
  if (access.state === "anonymous" || access.state === "unconfigured")
    notFound();
}

export async function redirectSignedIn() {
  const access = await accessContext();
  if (access.state === "approved") redirect("/inicio");
  if (access.state === "pending") redirect("/pendiente");
}

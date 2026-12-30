"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isOlderThanLastSave } from "@/lib/remembered-screens";

export default function RereadAfterSaveEffect({ copy }: { copy: string }) {
  const router = useRouter();
  useEffect(() => {
    if (isOlderThanLastSave(copy)) router.refresh();
  }, [copy, router]);
  return null;
}

"use client";
import type { ReactNode } from "react";
import { useWide } from "@/components/meeting/meeting-desk";

/** A phone gets `phone`; a computer, `wide`. Only one of them is in the page. */
export function ByWidth({
  phone,
  wide,
}: {
  phone: ReactNode;
  wide: ReactNode;
}) {
  return useWide() ? wide : phone;
}

/**
 * A column that exists only on a computer. On a phone there is no element at
 * all, so no spacing rule between neighbours changes.
 */
export function WideWrap({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return useWide() ? <div className={className}>{children}</div> : children;
}

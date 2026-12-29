"use client";
import type { ComponentProps } from "react";
import { DropdownMenu as Menu } from "radix-ui";
import { cn } from "@/lib/utils";

// Thin skin over Radix DropdownMenu (radix-ui): focus, arrow keys, Escape and
// outside-tap come from the library; only the look lives here (globals.css).
export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;
export function DropdownMenuContent({
  className,
  container,
  ...props
}: ComponentProps<typeof Menu.Content> & {
  /** The open modal <dialog> it belongs to; over the page when there is none. */
  container?: HTMLElement | null;
}) {
  return (
    <Menu.Portal container={container ?? undefined}>
      <Menu.Content
        sideOffset={8}
        collisionPadding={12}
        className={cn("menu-content", className)}
        {...props}
      />
    </Menu.Portal>
  );
}
export function DropdownMenuItem({
  className,
  ...props
}: ComponentProps<typeof Menu.Item>) {
  return <Menu.Item className={cn("menu-item", className)} {...props} />;
}
export function DropdownMenuLabel({
  className,
  ...props
}: ComponentProps<typeof Menu.Label>) {
  return <Menu.Label className={cn("menu-label", className)} {...props} />;
}
export function DropdownMenuSeparator({
  className,
  ...props
}: ComponentProps<typeof Menu.Separator>) {
  return (
    <Menu.Separator className={cn("menu-separator", className)} {...props} />
  );
}

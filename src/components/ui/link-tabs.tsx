import type { ReactNode } from "react";
import Link from "next/link";
import { NavPending } from "@/components/ui/nav-pending";

export function LinkTabs({
  label,
  className,
  current,
  tabs,
  accessory,
}: {
  label: string;
  className: string;
  current: string;
  tabs: readonly {
    key: string;
    href: string;
    label: ReactNode;
    /** Announced while it loads, for a tab without a loading screen. */
    loading?: string;
  }[];
  accessory?: ReactNode;
}) {
  return (
    <nav className={className} aria-label={label}>
      {accessory}
      {tabs.map(({ key, href, label, loading }) => (
        <Link
          key={key}
          href={href}
          aria-current={key === current ? "page" : undefined}
        >
          {label}
          <NavPending loading={loading} />
        </Link>
      ))}
    </nav>
  );
}

import type { ReactNode } from "react";
import Link from "next/link";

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
  tabs: readonly { key: string; href: string; label: ReactNode }[];
  accessory?: ReactNode;
}) {
  return (
    <nav className={className} aria-label={label}>
      {accessory}
      {tabs.map(({ key, href, label }) => (
        <Link
          key={key}
          href={href}
          aria-current={key === current ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

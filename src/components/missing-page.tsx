import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

/** «No existe»: says so and offers the way back. `AccessDenied` is its «no te toca» twin. */
export function MissingPage({
  title,
  description,
  href,
  label,
}: {
  title: string;
  description: string;
  href: string;
  label: string;
}) {
  return (
    <section className="panel empty empty-state-page">
      <span className="state-icon" aria-hidden="true">
        <SearchX size={28} />
      </span>
      <h1>{title}</h1>
      <p className="muted">{description}</p>
      <Button asChild>
        <Link href={href}>{label}</Link>
      </Button>
    </section>
  );
}

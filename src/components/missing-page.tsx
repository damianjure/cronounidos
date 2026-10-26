import Link from "next/link";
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
    <section className="panel empty">
      <h1>{title}</h1>
      <p className="muted">{description}</p>
      <Link className="button button-primary" href={href}>
        {label}
      </Link>
    </section>
  );
}

import type { RoleDescription } from "@/lib/area-roles";

// What a role lets a person do, shown right under the control that picks it:
// the owner's one-line phrase and, folded, the whole list («Ver todo lo que
// puede»). The text comes from describeRole (src/lib/area-roles.ts); nothing
// here decides access.
export function RoleDescriptionView({
  description,
}: {
  description: RoleDescription | null;
}) {
  if (!description) return null;
  return (
    <div className="role-description">
      <p className="muted">
        <strong>{description.name}:</strong> {description.summary}.
      </p>
      <details className="personas-advanced">
        <summary>Ver todo lo que puede</summary>
        <ul>
          {description.full.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

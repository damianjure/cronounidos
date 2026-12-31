/** The directory person a linked account belongs to. */
export function PersonLinkField({
  form,
  people,
  current,
}: {
  form: string;
  people: { id: string; name: string }[];
  current: string;
}) {
  return (
    <label className="field">
      Persona del directorio
      <select name="personId" form={form} defaultValue={current}>
        <option value="">Sin vincular</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

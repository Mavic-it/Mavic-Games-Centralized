export function CheckList({
  items,
  value,
  onChange,
  labelKey = "displayName",
}: {
  items: any[];
  value: string[];
  onChange: (v: string[]) => void;
  labelKey?: string;
}) {
  return (
    <div className="check-list">
      {items.map((p) => (
        <label key={p.id}>
          <input
            type="checkbox"
            checked={value.includes(p.id)}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...value, p.id]
                  : value.filter((id) => id !== p.id),
              )
            }
          />
          <span>{p[labelKey]}</span>
          {p.department && <small>{p.department.name}</small>}
        </label>
      ))}
    </div>
  );
}

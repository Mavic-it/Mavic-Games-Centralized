import { useState } from "react";
import { SearchBox } from "./common";
export function CheckList({
  items,
  value,
  onChange,
  labelKey = "displayName",
  disabled = false,
  searchable = false,
}: {
  items: any[];
  value: string[];
  onChange: (v: string[]) => void;
  labelKey?: string;
  disabled?: boolean;
  searchable?: boolean;
}) {
  const [search, setSearch] = useState("");
  const visible = items.filter((p) =>
    `${p[labelKey]} ${p.department?.name ?? ""} ${p.branch?.name ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <div className="check-list-control">
      {searchable && (
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search participants"
        />
      )}
      <div className="check-list">
        {visible.map((p) => (
          <label key={p.id}>
            <input
              type="checkbox"
              disabled={disabled}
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
            {(p.department || p.branch) && (
              <small>
                {[p.department?.name, p.branch?.name]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            )}
          </label>
        ))}
        {!visible.length && (
          <p className="check-list-empty">No matching participants.</p>
        )}
      </div>
    </div>
  );
}

import { useState } from "react";
import { Button } from "./ui/button";
import { SearchBox } from "./common";

export function PlayerSelector({
  players,
  value,
  onChange,
  excluded,
  onExclude,
  lockedExcluded = [],
}: {
  players: { id: string; displayName: string }[];
  value: string[];
  onChange: (ids: string[]) => void;
  excluded: string[];
  onExclude: (ids: string[]) => void;
  lockedExcluded?: string[];
}) {
  const [search, setSearch] = useState("");
  const visible = players.filter((p) =>
    p.displayName.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search participants"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange(players.map((p) => p.id))}
        >
          Select all
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange([])}
        >
          Clear
        </Button>
      </div>
      <div className="participant-grid">
        {visible.map((p) => (
          <div key={p.id} className={excluded.includes(p.id) ? "excluded" : ""}>
            <label>
              <input
                type="checkbox"
                checked={value.includes(p.id) && !excluded.includes(p.id)}
                disabled={excluded.includes(p.id)}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...value, p.id]
                      : value.filter((id) => id !== p.id),
                  )
                }
              />
              {p.displayName}
            </label>
            {lockedExcluded.includes(p.id) ? (
              <small>Excluded by event</small>
            ) : (
              <button
                type="button"
                className="text-link"
                aria-label={`${excluded.includes(p.id) ? "Include" : "Exclude"} ${p.displayName}`}
                onClick={() => {
                  const isExcluded = excluded.includes(p.id);
                  onExclude(
                    isExcluded
                      ? excluded.filter((id) => id !== p.id)
                      : [...excluded, p.id],
                  );
                  if (isExcluded && !value.includes(p.id))
                    onChange([...value, p.id]);
                }}
              >
                {excluded.includes(p.id) ? "Include" : "Exclude"}
              </button>
            )}
          </div>
        ))}
        {!visible.length && <p>No matching players.</p>}
      </div>
    </>
  );
}

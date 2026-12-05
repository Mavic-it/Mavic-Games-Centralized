import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "./ui/button";
import { act, send } from "../lib";
export function CreatableLookup({
  label,
  endpoint,
  items,
  value,
  onChange,
}: {
  label: string;
  endpoint: string;
  items: { id: string; name: string }[];
  value: string | null | undefined;
  onChange: (id: string | null) => void;
}) {
  const id = useId();
  const [adding, setAdding] = useState(false),
    [name, setName] = useState(""),
    [busy, setBusy] = useState(false);
  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const existing = items.find(
      (item) => item.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
    );
    if (existing) {
      onChange(existing.id);
      setAdding(false);
      setName("");
      return;
    }
    setBusy(true);
    if (
      await act(async () => {
        const item = await send(endpoint, { name: trimmed });
        onChange(item.id);
      }, `${label} added`)
    ) {
      setAdding(false);
      setName("");
    }
    setBusy(false);
  };
  return (
    <div className="field creatable-lookup">
      <div className="field-heading">
        <label htmlFor={id}>{label}</label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`New ${label.toLowerCase()}`}
          onClick={() => setAdding(!adding)}
        >
          <Plus size={14} />
          New
        </Button>
      </div>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
      >
        <option value="">No {label.toLowerCase()}</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      {adding && (
        <div className="lookup-create">
          <input
            autoFocus
            aria-label={`New ${label.toLowerCase()} name`}
            placeholder={`${label} name`}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void create();
              }
            }}
          />
          <Button
            type="button"
            size="sm"
            disabled={busy || !name.trim()}
            onClick={create}
          >
            {busy ? "Adding…" : "Add"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => setAdding(false)}
          >
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

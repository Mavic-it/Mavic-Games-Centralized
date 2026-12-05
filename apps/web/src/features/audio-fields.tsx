import { Field } from "../components/common";
import type { AudioAsset } from "../../../../packages/shared/src/event-audio";

export function AudioSelect({
  assets,
  label,
  value,
  onChange,
  placeholder = "Choose audio",
  required,
}: {
  assets: Pick<AudioAsset, "id" | "name" | "archived" | "mime">[];
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <Field label={label}>
      <select
        value={value ?? ""}
        required={required}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">{placeholder}</option>
        {assets
          .filter((asset) => !asset.archived && asset.mime.startsWith("audio/"))
          .map((asset) => (
            <option key={asset.id} value={asset.id}>
              {asset.name}
            </option>
          ))}
      </select>
    </Field>
  );
}

export function VolumeSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="audio-slider">
      <span>
        {label}
        <span aria-hidden="true">{Math.round(value * 100)}%</span>
      </span>
      <input
        aria-label={label}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export function timecode(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function moveItem<T>(items: T[], from: number, to: number) {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

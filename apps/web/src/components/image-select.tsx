import { useData } from "../lib";
import { Field } from "./common";
export function ImageSelect({
  value,
  onChange,
  label = "Picture (optional)",
}: {
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  label?: string;
}) {
  const { data } = useData("/media");
  return (
    <Field label={label}>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
      >
        <option value="">No image</option>
        {data
          ?.filter((m: any) => m.mime.startsWith("image") && !m.archived)
          .map((m: any) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
      </select>
    </Field>
  );
}

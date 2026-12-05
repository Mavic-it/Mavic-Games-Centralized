import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Field } from "./common";
import { Button } from "./ui/button";
import { act, api, useData } from "../lib";

export function MediaAssetPicker({
  label,
  value,
  onChange,
  kind = "audio",
  onSetStop,
  volume = 0.8,
}: {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  kind?: "audio" | "video" | "image";
  onSetStop?: (time: number) => void;
  volume?: number;
}) {
  const { data: media } = useData("/media");
  const input = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [busy, setBusy] = useState(false);
  const selected = media?.find((m: any) => m.id === value);
  return (
    <div className="asset-picker">
      <Field label={label}>
        <select
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value || null)}
        >
          <option value="">Choose a local file</option>
          {media
            ?.filter((m: any) => !m.archived && m.mime.startsWith(`${kind}/`))
            .map((m: any) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
        </select>
      </Field>
      <div className="actions wrap">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Upload size={15} />
          {busy ? "Uploading…" : "Upload new file"}
        </Button>
        {value && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange(null)}
          >
            Remove association
          </Button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept={
          kind === "audio"
            ? ".mp3,.wav,.ogg,.m4a"
            : kind === "video"
              ? ".mp4,.webm"
              : ".jpg,.jpeg,.png,.webp"
        }
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true);
          await act(async () => {
            const form = new FormData();
            form.append("files", file);
            form.append(
              "category",
              kind === "audio" ? "original-songs" : "question-images",
            );
            const assets = await api("/media", { method: "POST", body: form });
            onChange(assets[0].id);
          }, "Local media ready");
          setBusy(false);
          if (input.current) input.current.value = "";
        }}
      />
      {selected && (
        <div className="resource-preview">
          {kind === "audio" ? (
            <>
              <audio
                key={value}
                ref={audio}
                controls
                preload="metadata"
                src={`/api/media/${value}/file`}
                onLoadedMetadata={() => {
                  if (audio.current) audio.current.volume = volume;
                }}
              />
              {onSetStop && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onSetStop(
                      Math.round((audio.current?.currentTime ?? 0) * 100) / 100,
                    )
                  }
                >
                  Set Stop Time
                </Button>
              )}
            </>
          ) : kind === "video" ? (
            <video
              controls
              preload="metadata"
              className="media-preview"
              src={`/api/media/${value}/file`}
            />
          ) : (
            <img
              className="media-preview"
              src={`/api/media/${value}/file`}
              alt="Selected question resource"
            />
          )}
        </div>
      )}
    </div>
  );
}

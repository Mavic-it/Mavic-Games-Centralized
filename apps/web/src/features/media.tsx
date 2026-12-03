import { Film, HardDrive, Music, Pencil, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import {
  Badge,
  Empty,
  ErrorBox,
  Field,
  Modal,
  PageTitle,
  SearchBox,
} from "../components/common";
import { Button } from "../components/ui/button";
import { act, api, bytes, send, useData, useUI } from "../lib";
export function Media() {
  const { data: media, error } = useData("/media");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [preview, setPreview] = useState<any>(null);
  const [edit, setEdit] = useState<any>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const categories = [
    "movie-soundtracks",
    "tv-soundtracks",
    "commercial-jingles",
    "original-songs",
    "instrumentals",
    "karaoke",
    "celebrity-voices",
    "impersonations",
    "movie-clips",
    "celebrity-pictures",
    "movie-posters",
    "question-images",
    "answer-images",
    "sound-effects",
    "backgrounds",
  ];
  const [uploadCategory, setUploadCategory] = useState("original-songs");
  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    const form = new FormData();
    Array.from(files).forEach((f) => form.append("files", f));
    form.append("category", uploadCategory);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media");
    setProgress(0);
    xhr.upload.onprogress = (e) =>
      setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      if (xhr.status >= 200 && xhr.status < 300)
        act(async () => {}, "Local media uploaded");
      else
        useUI
          .getState()
          .notify(JSON.parse(xhr.responseText).error ?? "Upload failed");
    };
    xhr.onerror = () => {
      setProgress(null);
      useUI.getState().notify("Upload connection failed");
    };
    xhr.send(form);
  };
  return (
    <>
      <PageTitle
        eyebrow="LOCALLY STORED. READY TO PLAY."
        title="Media library"
        description="Your soundtracks, mystery voices, movie moments and reveal images."
      >
        <Badge>
          <HardDrive size={14} />
          {bytes(media?.reduce((n: number, m: any) => n + m.size, 0) ?? 0)} used
        </Badge>
        <Button onClick={() => fileRef.current?.click()}>
          <Upload size={16} /> Upload media
        </Button>
        <input
          ref={fileRef}
          hidden
          type="file"
          multiple
          accept=".mp3,.wav,.ogg,.mp4,.webm,.jpg,.jpeg,.png,.webp"
          onChange={(e) => upload(e.target.files)}
        />
      </PageTitle>
      <div
        className="upload-zone"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter") fileRef.current?.click();
        }}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files);
        }}
      >
        <Upload size={30} />
        <h3>
          {progress !== null
            ? `Uploading… ${progress}%`
            : "Drop a little magic here"}
        </h3>
        <p>
          Drag files here or click to browse · MP3, WAV, OGG, MP4, WebM, JPG,
          PNG, WebP
        </p>
        {progress !== null && <progress max="100" value={progress} />}
      </div>
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search your media…"
        />
        <select
          aria-label="Media category filter"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <label className="inline-check push">
          Upload into
          <select
            aria-label="Upload category"
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <ErrorBox error={error} />
      ) : !media?.length ? (
        <Empty
          title="Your library starts with you"
          text="Upload media you have permission to use. No recordings are downloaded automatically."
        />
      ) : (
        <div className="media-grid">
          {media
            .filter(
              (m: any) =>
                (category === "all" || m.category === category) &&
                m.name.toLowerCase().includes(search.toLowerCase()),
            )
            .map((m: any) => (
              <div className="panel media-card" key={m.id}>
                <button
                  className="media-thumbnail"
                  onClick={() => setPreview(m)}
                  aria-label={`Preview ${m.name}`}
                >
                  {m.mime.startsWith("image") ? (
                    <img
                      loading="lazy"
                      src={`/api/media/${m.id}/thumbnail`}
                      alt={m.name}
                    />
                  ) : m.mime.startsWith("audio") ? (
                    <Music size={44} />
                  ) : (
                    <Film size={44} />
                  )}
                </button>
                <h3>{m.name}</h3>
                <p>
                  {m.category} · {bytes(m.size)}
                </p>
                <div className="section-heading">
                  <Badge>
                    {m.archived ? "Archived" : `${m._count.questions} uses`}
                  </Badge>
                  <div className="actions">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Edit media"
                      onClick={() => setEdit(m)}
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete unused media"
                      onClick={() => {
                        if (
                          confirm(
                            "Permanently delete this unused local media file?",
                          )
                        )
                          act(() =>
                            api(`/media/${m.id}`, { method: "DELETE" }),
                          );
                      }}
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
        </div>
      )}
      {preview && (
        <Modal title={preview.name} onClose={() => setPreview(null)} wide>
          {preview.mime.startsWith("image") ? (
            <img
              className="media-preview"
              src={`/api/media/${preview.id}/file`}
              alt={preview.name}
            />
          ) : preview.mime.startsWith("audio") ? (
            <audio
              controls
              src={`/api/media/${preview.id}/file`}
              onError={() =>
                useUI
                  .getState()
                  .notify(
                    "Your browser cannot decode this file. Convert it to MP3 or WAV.",
                  )
              }
            />
          ) : (
            <video
              className="media-preview"
              controls
              src={`/api/media/${preview.id}/file`}
              onError={() =>
                useUI
                  .getState()
                  .notify(
                    "Your browser cannot decode this video. Convert it to H.264 MP4 or WebM.",
                  )
              }
            />
          )}
          <p className="muted">
            Preview plays on the host. During games, audio plays on the
            projection screen.
          </p>
        </Modal>
      )}
      {edit && <MediaEditor media={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function MediaEditor({ media, onClose }: { media: any; onClose: () => void }) {
  const [m, setM] = useState({ ...media, tags: media.tags.join(", ") });
  return (
    <Modal title="Media settings" onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await act(() =>
              send(
                `/media/${media.id}`,
                {
                  name: m.name,
                  category: m.category,
                  tags: m.tags
                    .split(",")
                    .map((s: string) => s.trim())
                    .filter(Boolean),
                  volume: Number(m.volume),
                  start: Number(m.start),
                  end: m.end == null || m.end === "" ? null : Number(m.end),
                  archived: m.archived,
                },
                "PUT",
              ),
            )
          )
            onClose();
        }}
      >
        {["name", "category", "tags", "start", "end", "volume"].map((k) => (
          <Field
            key={k}
            label={
              k === "start"
                ? "Start timestamp (seconds)"
                : k === "end"
                  ? "End timestamp (seconds)"
                  : k === "volume"
                    ? "Volume (0–1)"
                    : k
            }
          >
            <input
              type={["start", "end", "volume"].includes(k) ? "number" : "text"}
              step="any"
              value={m[k] ?? ""}
              onChange={(e) => setM({ ...m, [k]: e.target.value })}
            />
          </Field>
        ))}
        <label className="inline-check">
          <input
            type="checkbox"
            checked={m.archived}
            onChange={(e) => setM({ ...m, archived: e.target.checked })}
          />
          Archive media
        </label>
        <div className="modal-footer">
          <Button>Save media settings</Button>
        </div>
      </form>
    </Modal>
  );
}

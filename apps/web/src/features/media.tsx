import { Film, HardDrive, Music, Pencil, Trash2, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import {
  Badge,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  ModalActions,
  PageTitle,
  SearchBox,
} from "../components/common";
import { Button } from "../components/ui/button";
import { ConfirmationDialog } from "../components/confirmation-dialog";
import { act, api, bytes, send, useData, useUI } from "../lib";
export function Media() {
  const { data: media, error, isLoading } = useData("/media");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [preview, setPreview] = useState<any>(null);
  const [edit, setEdit] = useState<any>(null);
  const [pending, setPending] = useState<any>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const categories = [
    ...new Set([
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
      ...(media?.map((m: any) => m.category) ?? []),
    ]),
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
      else {
        let message = "Upload failed. Please try again.";
        try {
          message = JSON.parse(xhr.responseText).error ?? message;
        } catch {
          /* Server may return a non-JSON error. */
        }
        useUI.getState().notify(message);
      }
      if (fileRef.current) fileRef.current.value = "";
    };
    xhr.onerror = () => {
      setProgress(null);
      useUI.getState().notify("Upload connection failed");
    };
    xhr.send(form);
  };
  return (
    <>
      <PageTitle level={2} title="Media">
        <Badge>
          <HardDrive size={14} />
          {bytes(media?.reduce((n: number, m: any) => n + m.size, 0) ?? 0)} used
        </Badge>
        <Button
          disabled={progress !== null}
          onClick={() => fileRef.current?.click()}
        >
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
            : "Drop media files here"}
        </h3>
        <p>MP3, WAV, OGG, MP4, WebM, JPG, PNG, WebP</p>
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
      {isLoading ? (
        <Loading />
      ) : error ? (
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
                      onClick={() => setPending(m)}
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
      {pending && (
        <ConfirmationDialog
          title="Delete media?"
          description={`Permanently delete ${pending.name}? Only unused local files can be deleted.`}
          destructive
          confirmLabel="Delete media"
          onClose={() => setPending(null)}
          onConfirm={() =>
            act(
              () => api(`/media/${pending.id}`, { method: "DELETE" }),
              "Media deleted",
            )
          }
        />
      )}
    </>
  );
}

function MediaEditor({ media, onClose }: { media: any; onClose: () => void }) {
  const formId = useId();
  const [busy, setBusy] = useState(false);
  const [m, setM] = useState({ ...media, tags: media.tags.join(", ") });
  return (
    <Modal
      title="Media settings"
      onClose={onClose}
      className="media-settings-modal"
      footer={
        <ModalActions
          onCancel={onClose}
          form={formId}
          submitLabel="Save media settings"
          busy={busy}
        />
      }
    >
      <form
        id={formId}
        className="compact-form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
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
          setBusy(false);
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
      </form>
    </Modal>
  );
}

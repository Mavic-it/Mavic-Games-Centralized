import {
  FileAudio,
  FolderPlus,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  audioUrl,
  type AudioAsset,
} from "../../../../packages/shared/src/event-audio";
import {
  Empty,
  ErrorBox,
  Field,
  Modal,
  ModalActions,
  SearchBox,
} from "../components/common";
import { ConfirmationDialog } from "../components/confirmation-dialog";
import { Button } from "../components/ui/button";
import { act, api, bytes, queryClient, send, useData } from "../lib";
import { audioMixer, useMixer } from "./audio-mixer";
import { timecode } from "./audio-fields";

type LibraryData = { assets: AudioAsset[]; categories: string[] };
type References = {
  tracks: number;
  buttons: number;
  raffle: number;
  questions: number;
  settings: boolean;
  games: number;
  sessions: number;
};
type Metadata = {
  name: string;
  description: string;
  category: string;
  tags: string;
};
type PendingFile = {
  file: File;
  url: string;
  name: string;
  status?: string;
  saved?: boolean;
};
const allowed = ".mp3,.wav,.ogg,.m4a";
const emptyMetadata = (category: string): Metadata => ({
  name: "",
  description: "",
  category,
  tags: "",
});
export type AudioLimits = {
  storage: string;
  maxUploadMb: number;
  effectiveUploadMb: number;
};

function MetadataFields({
  value,
  setValue,
  categories,
  specifyTitle,
}: {
  value: Metadata;
  setValue: (value: Metadata) => void;
  categories: string[];
  specifyTitle?: boolean;
}) {
  return (
    <>
      {specifyTitle && (
        <Field label="Audio title">
          <input
            value={value.name}
            required
            maxLength={200}
            onChange={(event) =>
              setValue({ ...value, name: event.target.value })
            }
          />
        </Field>
      )}
      <div className="form-grid">
        <Field label="Category">
          <select
            value={value.category}
            onChange={(event) =>
              setValue({ ...value, category: event.target.value })
            }
          >
            {categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </Field>
        <Field label="Tags (comma separated)">
          <input
            value={value.tags}
            onChange={(event) =>
              setValue({ ...value, tags: event.target.value })
            }
          />
        </Field>
      </div>
      <Field label="Description">
        <textarea
          value={value.description}
          maxLength={2000}
          onChange={(event) =>
            setValue({ ...value, description: event.target.value })
          }
        />
      </Field>
    </>
  );
}

function PreviewButton({
  id,
  url,
  name,
}: {
  id: string;
  url: string;
  name: string;
}) {
  const key = `preview:${id}`;
  const playing = useMixer((mixer) => mixer.effects.includes(key));
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={`${playing ? "Stop preview of" : "Preview"} ${name}`}
      onClick={() => {
        if (playing) audioMixer.stopEffect(key);
        else {
          audioMixer.stopEffects("preview:");
          audioMixer.effect(key, { url, name });
        }
      }}
    >
      {playing ? <Pause size={16} /> : <Play size={16} />}
    </Button>
  );
}

function UploadAudio({
  categories,
  onClose,
}: {
  categories: string[];
  onClose: () => void;
}) {
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [value, setValue] = useState(() =>
    emptyMetadata(categories[0] ?? "Background Music"),
  );
  const [busy, setBusy] = useState(false);
  const { data: limits } = useData<AudioLimits>("/event-audio/limits");
  const form = useId();
  const previewUrls = useRef<string[]>([]);
  useEffect(
    () => () => {
      audioMixer.stopEffects("preview:");
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const next = [...files];
    try {
      for (const [index, item] of files.entries()) {
        if (item.saved) continue;
        const body = new FormData();
        body.append("files", item.file);
        for (const [key, text] of Object.entries({ ...value, name: item.name }))
          body.append(key, text.trim());
        try {
          const [asset] = await api<(AudioAsset & { duplicate?: boolean })[]>(
            "/event-audio/library",
            { method: "POST", body },
          );
          next[index] = {
            ...item,
            saved: true,
            status: asset.duplicate
              ? `Existing recording: ${asset.name}`
              : "Saved",
          };
        } catch (error) {
          next[index] = { ...item, status: (error as Error).message };
        }
        setFiles([...next]);
      }
      await queryClient.invalidateQueries();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Upload audio"
      className="audio-modal"
      onClose={() => !busy && onClose()}
      footer={
        <div className="modal-actions">
          <Button variant="outline" disabled={busy} onClick={onClose}>
            {files.length && files.every((file) => file.saved)
              ? "Done"
              : "Close"}
          </Button>
          <Button
            form={form}
            type="submit"
            disabled={busy || !files.some((file) => !file.saved)}
          >
            <Upload size={16} /> {busy ? "Uploading…" : "Save recordings"}
          </Button>
        </div>
      }
    >
      <form id={form} className="audio-form" onSubmit={submit}>
        <Field
          label="Audio files"
          hint={`MP3, WAV, OGG, M4A${limits ? ` · Up to ${limits.effectiveUploadMb} MB each` : ""}`}
        >
          <input
            type="file"
            accept={allowed}
            multiple
            disabled={busy}
            onChange={(event) => {
              audioMixer.stopEffects("preview:");
              previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
              const selection = Array.from(event.target.files ?? []).map(
                (file) => ({
                  file,
                  url: URL.createObjectURL(file),
                  name: file.name.replace(/\.[^.]+$/, "").slice(0, 200),
                }),
              );
              previewUrls.current = selection.map((item) => item.url);
              setFiles(selection);
            }}
          />
        </Field>
        <MetadataFields
          categories={categories}
          value={value}
          setValue={setValue}
        />
        {files.map((item, index) => (
          <div className="audio-upload-row" key={item.url}>
            <PreviewButton id={item.url} url={item.url} name={item.name} />
            <Field
              label={`Audio title · ${item.file.name}`}
              hint={item.status ?? bytes(item.file.size)}
            >
              <input
                value={item.name}
                disabled={busy || item.saved}
                required
                maxLength={200}
                onChange={(event) =>
                  setFiles(
                    files.map((file, i) =>
                      i === index
                        ? { ...file, name: event.target.value }
                        : file,
                    ),
                  )
                }
              />
            </Field>
          </div>
        ))}
      </form>
    </Modal>
  );
}

function EditAudio({
  asset,
  categories,
  replacing,
  onClose,
}: {
  asset: AudioAsset;
  categories: string[];
  replacing: boolean;
  onClose: () => void;
}) {
  const [value, setValue] = useState<Metadata>({
    ...asset,
    tags: asset.tags.join(", "),
  });
  const [replacement, setReplacement] = useState<{
    file: File;
    url: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useId();
  useEffect(
    () => () => {
      audioMixer.stopEffects("preview:");
      if (replacement) URL.revokeObjectURL(replacement.url);
    },
    [replacement],
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const saved = await act(
      () => {
        if (replacing) {
          if (!replacement) throw Error("Choose a replacement recording.");
          const body = new FormData();
          body.append("file", replacement.file);
          return api(`/event-audio/library/${asset.id}/file`, {
            method: "PUT",
            body,
          });
        }
        return send(
          `/media/${asset.id}`,
          {
            ...value,
            tags: value.tags
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean),
          },
          "PUT",
        );
      },
      replacing ? "Recording replaced" : "Audio details saved",
    );
    setBusy(false);
    if (saved) {
      if (replacing) audioMixer.removeAsset(asset.id);
      onClose();
    }
  };
  return (
    <Modal
      title={replacing ? "Replace recording" : "Edit audio details"}
      className="audio-modal"
      onClose={() => !busy && onClose()}
      footer={
        <ModalActions
          onCancel={onClose}
          form={form}
          busy={busy}
          submitLabel={replacing ? "Replace recording" : "Save details"}
        />
      }
    >
      <form id={form} className="audio-form" onSubmit={submit}>
        {replacing ? (
          <>
            <p>
              Playlists, questions, and sound settings using {asset.name} will
              use the replacement recording.
            </p>
            <Field label="Replacement audio">
              <input
                type="file"
                accept={allowed}
                required
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  setReplacement(
                    file ? { file, url: URL.createObjectURL(file) } : null,
                  );
                }}
              />
            </Field>
            {replacement && (
              <PreviewButton
                id={replacement.url}
                url={replacement.url}
                name={replacement.file.name}
              />
            )}
          </>
        ) : (
          <MetadataFields
            categories={categories}
            value={value}
            setValue={setValue}
            specifyTitle
          />
        )}
      </form>
    </Modal>
  );
}

function DeleteAudio({
  asset,
  onClose,
}: {
  asset: AudioAsset;
  onClose: () => void;
}) {
  const { data, error } = useData<References>(
    `/event-audio/library/${asset.id}/references`,
  );
  if (!data || data.questions || data.games || data.settings || data.sessions) {
    return (
      <Modal title={`Delete ${asset.name}?`} onClose={onClose}>
        {error ? (
          <ErrorBox error={error} />
        ) : data ? (
          <p>
            This recording is in use by{" "}
            {[
              data.questions && `${data.questions} question(s)`,
              data.games && `${data.games} game default(s)`,
              data.settings && "global Sound & Feedback settings",
              data.sessions && `${data.sessions} game session(s)`,
            ]
              .filter(Boolean)
              .join(", ")}
            . Reassign its uses before deleting, or replace the recording in
            place.
          </p>
        ) : (
          <p>Checking references…</p>
        )}
      </Modal>
    );
  }
  return (
    <ConfirmationDialog
      title={`Delete ${asset.name}?`}
      onClose={onClose}
      destructive
      confirmLabel="Delete recording"
      description={[
        "The recording will be removed from the local library.",
        data.tracks ? `${data.tracks} playlist cue(s) will be removed.` : "",
        data.buttons
          ? `${data.buttons} soundboard assignment(s) will be cleared.`
          : "",
        data.raffle ? `${data.raffle} raffle preset(s) will be updated.` : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onConfirm={async () => {
        const deleted = await act(
          () =>
            api(
              `/media/${asset.id}?detach=${!!(data.tracks || data.buttons || data.raffle)}`,
              { method: "DELETE" },
            ),
          "Recording deleted",
        );
        if (deleted) audioMixer.removeAsset(asset.id);
        return deleted;
      }}
    />
  );
}

function AudioDuration({ asset }: { asset: AudioAsset }) {
  const [duration, setDuration] = useState<number | null>(asset.duration);
  const [error, setError] = useState(false);
  if (duration !== null) return <span>{timecode(duration)}</span>;
  return (
    <button
      type="button"
      className="audio-duration"
      onClick={() => {
        void api<{ duration: number }>(
          `/event-audio/library/${asset.id}/duration`,
        )
          .then((data) => setDuration(data.duration))
          .catch(() => setError(true));
      }}
    >
      {error ? "Retry duration" : "Read duration"}
    </button>
  );
}

export function AudioLibrary({ library }: { library: LibraryData }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [upload, setUpload] = useState(false);
  const [newCategory, setNewCategory] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<{
    asset: AudioAsset;
    kind: "edit" | "replace" | "delete";
  } | null>(null);
  const form = useId();
  const term = query.trim().toLowerCase();
  const filtered = library.assets.filter(
    (asset) =>
      (!category || asset.category === category) &&
      [asset.name, asset.description, asset.category, ...asset.tags].some(
        (text) => text.toLowerCase().includes(term),
      ),
  );
  useEffect(() => () => audioMixer.stopEffects("preview:"), []);
  return (
    <>
      <section className="panel audio-library">
        <div className="audio-section-head">
          <div>
            <h2>Audio Library</h2>
            <p>{library.assets.length} local recordings</p>
          </div>
          <div className="actions wrap">
            <Button
              variant="outline"
              onClick={() => {
                setName("");
                setNewCategory(true);
              }}
            >
              <FolderPlus size={17} /> New category
            </Button>
            <Button onClick={() => setUpload(true)}>
              <Upload size={17} /> Upload audio
            </Button>
          </div>
        </div>
        <div className="audio-filters">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Search titles, descriptions, or tags"
          />
          <select
            aria-label="Filter by audio category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">All categories</option>
            {library.categories.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        {filtered.length ? (
          <ul className="audio-library-list">
            {filtered.map((asset) => (
              <li key={asset.id}>
                <span className="audio-file-icon">
                  <FileAudio size={22} />
                </span>
                <div className="audio-file-info">
                  <strong>{asset.name}</strong>
                  <small>
                    {asset.category} ·{" "}
                    <AudioDuration key={asset.checksum} asset={asset} /> ·{" "}
                    {bytes(asset.size)}
                  </small>
                  {asset.description && <p>{asset.description}</p>}
                  {asset.tags.length > 0 && (
                    <div className="audio-tags">
                      {asset.tags.map((tag, index) => (
                        <span key={`${tag}:${index}`}>{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="audio-row-actions">
                  <PreviewButton
                    id={asset.id}
                    name={asset.name}
                    url={audioUrl(asset.id, asset.checksum)}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${asset.name}`}
                    onClick={() => setEdit({ asset, kind: "edit" })}
                  >
                    <Pencil size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Replace ${asset.name}`}
                    onClick={() => setEdit({ asset, kind: "replace" })}
                  >
                    <RefreshCw size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${asset.name}`}
                    onClick={() => setEdit({ asset, kind: "delete" })}
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty
            title={
              library.assets.length
                ? "No matching recordings"
                : "Your audio library is empty"
            }
            text={
              library.assets.length
                ? "Try a different search or category."
                : "Upload local music, game clips, and sound effects to get started."
            }
          />
        )}
      </section>
      {upload && (
        <UploadAudio
          categories={library.categories}
          onClose={() => setUpload(false)}
        />
      )}
      {newCategory && (
        <Modal
          title="New audio category"
          onClose={() => !busy && setNewCategory(false)}
          footer={
            <ModalActions
              form={form}
              onCancel={() => setNewCategory(false)}
              submitLabel="Create category"
              busy={busy}
            />
          }
        >
          <form
            id={form}
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              const saved = await act(
                () => send("/event-audio/categories", { name }),
                "Category created",
              );
              setBusy(false);
              if (saved) setNewCategory(false);
            }}
          >
            <Field label="Category name">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                maxLength={100}
              />
            </Field>
          </form>
        </Modal>
      )}
      {edit?.kind === "delete" && (
        <DeleteAudio asset={edit.asset} onClose={() => setEdit(null)} />
      )}
      {edit && edit.kind !== "delete" && (
        <EditAudio
          asset={edit.asset}
          categories={library.categories}
          replacing={edit.kind === "replace"}
          onClose={() => setEdit(null)}
        />
      )}
    </>
  );
}

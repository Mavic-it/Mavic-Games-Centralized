import {
  ArrowDown,
  ArrowUp,
  CalendarPlus,
  Copy,
  GripVertical,
  ListMusic,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import {
  levels,
  playlistModes,
  trackSchema,
  type AudioAsset,
  type AudioEvent,
  type AudioTrackDraft,
  type Playlist,
  type PlaylistDraft,
  type RafflePreset,
} from "../../../../packages/shared/src/event-audio";
import { Empty, Field, Modal, ModalActions } from "../components/common";
import { ConfirmationDialog } from "../components/confirmation-dialog";
import { Button } from "../components/ui/button";
import { act, api, send } from "../lib";
import { AudioSelect, moveItem, timecode, VolumeSlider } from "./audio-fields";
import { audioMixer, useMixer } from "./audio-mixer";

export type EventAudioData = {
  playlists: Playlist[];
  soundboard: import("../../../../packages/shared/src/event-audio").SoundButton[];
  raffle: RafflePreset[];
};
export const eventAudioPath = (eventId: string) =>
  `/event-audio/events/${eventId}`;

export function EventSelector({
  events,
  value,
  change,
}: {
  events: AudioEvent[];
  value: string;
  change: (id: string) => void;
}) {
  return (
    <Field label="Active event">
      <select value={value} onChange={(event) => change(event.target.value)}>
        {events.length === 0 && <option value="">No events yet</option>}
        {events.map((event) => (
          <option value={event.id} key={event.id}>
            {event.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

type Cue = AudioTrackDraft & { key: string };
function PlaylistEditor({
  eventId,
  source,
  duplicate,
  assets,
  onClose,
}: {
  eventId: string;
  source?: Playlist;
  duplicate?: boolean;
  assets: AudioAsset[];
  onClose: () => void;
}) {
  const [name, setName] = useState(
    source ? `${source.name}${duplicate ? " copy" : ""}`.slice(0, 150) : "",
  );
  const [mode, setMode] = useState<Playlist["mode"]>(source?.mode ?? "once");
  const [autoNext, setAutoNext] = useState(source?.autoNext ?? true);
  const [tracks, setTracks] = useState<Cue[]>(
    source?.tracks.map(({ id, media: _media, ...track }) => ({
      ...track,
      id: duplicate ? undefined : id,
      key: id,
    })) ?? [],
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useId();
  const editing = !!source && !duplicate;
  const findAsset = (id: string) => assets.find((asset) => asset.id === id);
  const update = (index: number, patch: Partial<AudioTrackDraft>) =>
    setTracks((current) =>
      current.map((track, i) => (i === index ? { ...track, ...patch } : track)),
    );
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const body: PlaylistDraft = {
      name,
      mode,
      autoNext,
      tracks: tracks.map(({ key: _key, ...track }) => track),
    };
    const path = `${eventAudioPath(eventId)}/playlists${editing ? `/${source.id}` : ""}`;
    const saved = await act(
      () => send(path, body, editing ? "PUT" : "POST"),
      "Playlist saved",
    );
    setBusy(false);
    if (saved) onClose();
  };
  return (
    <Modal
      title={
        editing
          ? "Edit playlist"
          : duplicate
            ? "Duplicate playlist"
            : "New playlist"
      }
      className="audio-modal audio-wide-modal"
      onClose={() => !busy && onClose()}
      footer={
        <ModalActions
          form={form}
          onCancel={onClose}
          busy={busy}
          submitLabel="Save playlist"
        />
      }
    >
      <form id={form} className="audio-form" onSubmit={save}>
        <div className="form-grid">
          <Field label="Playlist name">
            <input
              value={name}
              maxLength={150}
              required
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field label="Playback mode">
            <select
              value={mode}
              onChange={(event) =>
                setMode(event.target.value as Playlist["mode"])
              }
            >
              {Object.entries(playlistModes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <label className="audio-check">
          <input
            type="checkbox"
            checked={autoNext}
            onChange={(event) => setAutoNext(event.target.checked)}
          />{" "}
          Automatically advance
        </label>
        <div className="audio-add-row">
          <AudioSelect
            assets={assets}
            label="Library audio"
            value={chosen}
            onChange={setChosen}
          />
          <Button
            type="button"
            variant="outline"
            disabled={!chosen || tracks.length >= 500}
            onClick={() => {
              if (!chosen) return;
              setTracks([
                ...tracks,
                {
                  ...trackSchema.parse({ mediaId: chosen }),
                  key: crypto.randomUUID(),
                },
              ]);
              setChosen(null);
            }}
          >
            <Plus size={16} /> Add track
          </Button>
        </div>
        <ol className="audio-cue-editor">
          {tracks.map((track, index) => {
            const asset = findAsset(track.mediaId);
            const title = asset?.name ?? "Unavailable recording";
            return (
              <li
                key={track.key}
                className={dragging === index ? "dragging" : ""}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragging !== null)
                    setTracks(moveItem(tracks, dragging, index));
                  setDragging(null);
                }}
              >
                <div className="audio-cue-editor-row">
                  <span
                    className="audio-drag"
                    draggable
                    aria-hidden="true"
                    title="Drag to reorder"
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", track.key);
                      setDragging(index);
                    }}
                    onDragEnd={() => setDragging(null)}
                  >
                    <GripVertical size={18} />
                  </span>
                  <strong>{title}</strong>
                  <small>
                    {track.manualCue
                      ? "Manual cue"
                      : timecode(asset?.duration ?? null)}
                  </small>
                  <div className="audio-row-actions">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Move ${title} up`}
                      disabled={index === 0}
                      onClick={() =>
                        setTracks(moveItem(tracks, index, index - 1))
                      }
                    >
                      <ArrowUp size={15} />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Move ${title} down`}
                      disabled={index === tracks.length - 1}
                      onClick={() =>
                        setTracks(moveItem(tracks, index, index + 1))
                      }
                    >
                      <ArrowDown size={15} />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Remove ${title}`}
                      onClick={() =>
                        setTracks(tracks.filter((_, i) => i !== index))
                      }
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>
                <details className="audio-track-options">
                  <summary>Cue settings</summary>
                  <div className="form-grid">
                    <Field label="Start (seconds)">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={track.start}
                        onChange={(event) =>
                          update(index, { start: Number(event.target.value) })
                        }
                      />
                    </Field>
                    <Field label="End (seconds)">
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        placeholder="End of recording"
                        value={track.end ?? ""}
                        onChange={(event) =>
                          update(index, {
                            end:
                              event.target.value === ""
                                ? null
                                : +event.target.value,
                          })
                        }
                      />
                    </Field>
                    {(["fadeIn", "fadeOut"] as const).map((key) => (
                      <Field
                        key={key}
                        label={
                          key === "fadeIn"
                            ? "Fade in (seconds)"
                            : "Fade out (seconds)"
                        }
                      >
                        <input
                          type="number"
                          min={0}
                          max={30}
                          step="any"
                          placeholder="Use default fade"
                          value={track[key] ?? ""}
                          onChange={(event) =>
                            update(index, {
                              [key]:
                                event.target.value === ""
                                  ? null
                                  : +event.target.value,
                            })
                          }
                        />
                      </Field>
                    ))}
                  </div>
                  <VolumeSlider
                    label="Track volume"
                    value={track.volume}
                    onChange={(volume) => update(index, { volume })}
                  />
                  <label className="audio-check">
                    <input
                      type="checkbox"
                      checked={track.manualCue}
                      onChange={(event) =>
                        update(index, { manualCue: event.target.checked })
                      }
                    />{" "}
                    Wait for manual cue
                  </label>
                </details>
              </li>
            );
          })}
        </ol>
      </form>
    </Modal>
  );
}

function EventEditor({
  source,
  onClose,
  change,
}: {
  source?: AudioEvent;
  onClose: () => void;
  change: (id: string) => void;
}) {
  const [name, setName] = useState(
    source ? `${source.name} copy`.slice(0, 150) : "",
  );
  const [date, setDate] = useState(() => {
    const now = source ? new Date(source.date) : new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  });
  const [busy, setBusy] = useState(false);
  const form = useId();
  return (
    <Modal
      title={source ? "Duplicate event audio" : "New event"}
      onClose={() => !busy && onClose()}
      footer={
        <ModalActions
          form={form}
          submitLabel={source ? "Duplicate event" : "Create event"}
          busy={busy}
          onCancel={onClose}
        />
      }
    >
      <form
        id={form}
        className="audio-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          let created: AudioEvent | undefined;
          const saved = await act(
            async () => {
              created = await send(
                source
                  ? `${eventAudioPath(source.id)}/duplicate`
                  : "/event-audio/events",
                {
                  name,
                  date: new Date(`${date}T12:00:00`).toISOString(),
                },
              );
            },
            source ? "Event audio duplicated" : "Event created",
          );
          setBusy(false);
          if (saved && created) {
            change(created.id);
            onClose();
          }
        }}
      >
        <Field label="Event name">
          <input
            value={name}
            required
            maxLength={150}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Event date">
          <input
            type="date"
            value={date}
            required
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        {source && (
          <p>
            The copy uses the same library recordings for its playlists,
            soundboard, and raffle presets.
          </p>
        )}
      </form>
    </Modal>
  );
}

export function RaffleEditor({
  eventId,
  presets,
  assets,
  onClose,
}: {
  eventId: string;
  presets: RafflePreset[];
  assets: AudioAsset[];
  onClose: () => void;
}) {
  const [tier, setTier] = useState<RafflePreset["tier"]>("minor");
  const [drafts, setDrafts] = useState<
    Partial<Record<RafflePreset["tier"], RafflePreset>>
  >(() => Object.fromEntries(presets.map((preset) => [preset.tier, preset])));
  const [busy, setBusy] = useState(false);
  const form = useId();
  const draft = drafts[tier] ?? {
    tier,
    suspenseId: null,
    drumrollId: null,
    celebrationId: null,
    fade: audioMixer.settings.fadeDuration,
  };
  const update = (patch: Partial<RafflePreset>) =>
    setDrafts({ ...drafts, [tier]: { ...draft, ...patch } });
  return (
    <Modal
      title="Raffle audio presets"
      onClose={() => !busy && onClose()}
      footer={
        <ModalActions
          form={form}
          submitLabel="Save preset"
          busy={busy}
          onCancel={onClose}
        />
      }
    >
      <form
        id={form}
        className="audio-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          await act(
            () => send(`${eventAudioPath(eventId)}/raffle`, draft, "PUT"),
            `${tier.charAt(0).toUpperCase() + tier.slice(1)} prize preset saved`,
          );
          setBusy(false);
        }}
      >
        <Field label="Prize tier">
          <select
            value={tier}
            onChange={(event) =>
              setTier(event.target.value as RafflePreset["tier"])
            }
          >
            {levels.map((item) => (
              <option key={item} value={item}>
                {item.charAt(0).toUpperCase() + item.slice(1)} prize
              </option>
            ))}
          </select>
        </Field>
        <AudioSelect
          assets={assets}
          label="Suspense music"
          value={draft.suspenseId}
          onChange={(suspenseId) => update({ suspenseId })}
          placeholder="Built-in suspense"
        />
        <AudioSelect
          assets={assets}
          label="Drumroll"
          value={draft.drumrollId}
          onChange={(drumrollId) => update({ drumrollId })}
          placeholder="Built-in drumroll"
        />
        <AudioSelect
          assets={assets}
          label="Winner celebration"
          value={draft.celebrationId}
          onChange={(celebrationId) => update({ celebrationId })}
          placeholder="Built-in victory cue"
        />
        <Field label="Transition fade (seconds)">
          <input
            type="number"
            min={0}
            max={30}
            step="any"
            value={draft.fade}
            onChange={(event) => update({ fade: Number(event.target.value) })}
          />
        </Field>
      </form>
    </Modal>
  );
}

export function EventPlaylists({
  events,
  eventId,
  change,
  data,
  assets,
}: {
  events: AudioEvent[];
  eventId: string;
  change: (id: string) => void;
  data?: EventAudioData;
  assets: AudioAsset[];
}) {
  const active = events.find((event) => event.id === eventId);
  const [eventEditor, setEventEditor] = useState<"new" | "duplicate" | null>(
    null,
  );
  const [editor, setEditor] = useState<{
    playlist?: Playlist;
    duplicate?: boolean;
  } | null>(null);
  const [deleting, setDeleting] = useState<Playlist | null>(null);
  const [raffle, setRaffle] = useState(false);
  return (
    <section className="panel audio-playlists">
      <div className="audio-section-head">
        <div>
          <h2>Event Playlists</h2>
          <p>
            Build and save an ordered set of cues for each part of your event.
          </p>
        </div>
        <Button onClick={() => setEventEditor("new")} variant="outline">
          <CalendarPlus size={17} /> New event
        </Button>
      </div>
      <div className="audio-event-tools">
        <EventSelector events={events} value={eventId} change={change} />
        {active && (
          <div className="actions wrap">
            <Button
              variant="outline"
              onClick={() => setEventEditor("duplicate")}
            >
              <Copy size={16} /> Duplicate event
            </Button>
            <Button
              variant="outline"
              onClick={() => setRaffle(true)}
              disabled={!data}
            >
              Raffle presets
            </Button>
            <Button onClick={() => setEditor({})} disabled={!data}>
              <Plus size={17} /> New playlist
            </Button>
          </div>
        )}
      </div>
      {data?.playlists.length ? (
        <ul className="audio-library-list audio-playlist-list">
          {data.playlists.map((playlist) => (
            <li key={playlist.id}>
              <span className="audio-file-icon">
                <ListMusic size={21} />
              </span>
              <div className="audio-file-info">
                <strong>{playlist.name}</strong>
                <small>
                  {playlist.tracks.length}{" "}
                  {playlist.tracks.length === 1 ? "track" : "tracks"} ·{" "}
                  {playlistModes[playlist.mode]}
                </small>
              </div>
              <div className="audio-row-actions">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${playlist.name}`}
                  onClick={() => setEditor({ playlist })}
                >
                  <Pencil size={16} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Duplicate ${playlist.name}`}
                  onClick={() => setEditor({ playlist, duplicate: true })}
                >
                  <Copy size={16} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${playlist.name}`}
                  onClick={() => setDeleting(playlist)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          title={eventId ? "No playlists yet" : "Create an event first"}
          text={
            eventId
              ? "Create a playlist and add tracks from the Audio Library."
              : "Playlists, raffle presets, and soundboard assignments are saved with each event."
          }
        />
      )}
      {eventEditor && (
        <EventEditor
          source={eventEditor === "duplicate" ? active : undefined}
          onClose={() => setEventEditor(null)}
          change={change}
        />
      )}
      {editor && (
        <PlaylistEditor
          source={editor.playlist}
          duplicate={editor.duplicate}
          assets={assets}
          eventId={eventId}
          onClose={() => setEditor(null)}
        />
      )}
      {raffle && (
        <RaffleEditor
          eventId={eventId}
          presets={data?.raffle ?? []}
          assets={assets}
          onClose={() => setRaffle(false)}
        />
      )}
      {deleting && (
        <ConfirmationDialog
          title={`Delete ${deleting.name}?`}
          description="This removes the playlist and its cues. Its recordings stay in the Audio Library."
          confirmLabel="Delete playlist"
          destructive
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            const deleted = await act(
              () =>
                api(`${eventAudioPath(eventId)}/playlists/${deleting.id}`, {
                  method: "DELETE",
                }),
              "Playlist deleted",
            );
            if (deleted && useMixer.getState().playlist?.id === deleting.id)
              audioMixer.select(null);
            return deleted;
          }}
        />
      )}
    </section>
  );
}

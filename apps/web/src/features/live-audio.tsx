import {
  AlarmClock,
  ArrowDown,
  ArrowUp,
  AudioLines,
  CheckCircle2,
  CircleX,
  Drum,
  Flame,
  Hand,
  ListMusic,
  Music2,
  PartyPopper,
  Pause,
  Play,
  Plus,
  Repeat2,
  Settings2,
  Shuffle,
  SkipBack,
  SkipForward,
  Square,
  Star,
  Timer,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import {
  audioUrl,
  defaultButtons,
  effectIcons,
  levels,
  playlistModes,
  type AudioAsset,
  type AudioEvent,
  type Playlist,
  type RafflePreset,
  type SoundButton,
} from "../../../../packages/shared/src/event-audio";
import { Field, Modal, ModalActions } from "../components/common";
import { Button } from "../components/ui/button";
import { act, send } from "../lib";
import { effectUrl } from "./audio-effects";
import { AudioSelect, moveItem, timecode, VolumeSlider } from "./audio-fields";
import { audioMixer, useMixer } from "./audio-mixer";
import {
  EventSelector,
  eventAudioPath,
  type EventAudioData,
} from "./audio-playlists";

const icons = {
  check: CheckCircle2,
  cross: CircleX,
  drum: Drum,
  hand: Hand,
  party: PartyPopper,
  timer: Timer,
  alarm: AlarmClock,
  flame: Flame,
  trophy: Trophy,
  star: Star,
  play: Play,
  stop: Square,
  music: Music2,
};
const fallback = defaultButtons.map((button) => ({
  ...button,
  id: button.builtin,
  mediaId: null,
  volume: 1,
  loop: false,
}));

function SoundboardEditor({
  eventId,
  buttons,
  assets,
  onClose,
}: {
  eventId: string;
  buttons: SoundButton[];
  assets: AudioAsset[];
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(buttons);
  const [busy, setBusy] = useState(false);
  const form = useId();
  const patch = (id: string, update: Partial<SoundButton>) =>
    setDraft((current) =>
      current.map((button) =>
        button.id === id ? { ...button, ...update } : button,
      ),
    );
  return (
    <Modal
      title="Customize soundboard"
      className="audio-modal audio-wide-modal"
      onClose={() => !busy && onClose()}
      footer={
        <ModalActions
          form={form}
          submitLabel="Save soundboard"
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
          const saved = await act(
            () => send(`${eventAudioPath(eventId)}/soundboard`, draft, "PUT"),
            "Soundboard saved",
          );
          setBusy(false);
          if (saved) {
            audioMixer.stopEffects(`board:${eventId}:`);
            onClose();
          }
        }}
      >
        <div className="actions wrap">
          <Button
            type="button"
            variant="outline"
            disabled={draft.length >= 40}
            onClick={() => {
              setDraft([
                ...draft,
                {
                  id: crypto.randomUUID(),
                  label: "New effect",
                  icon: "music",
                  color: "#34445e",
                  builtin: null,
                  mediaId: null,
                  volume: 1,
                  loop: false,
                },
              ]);
            }}
          >
            <Plus size={16} /> Add button
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setDraft(fallback)}
          >
            Restore default buttons
          </Button>
        </div>
        <ol className="audio-cue-editor">
          {draft.map((button, index) => {
            const Icon = icons[button.icon];
            return (
              <li key={button.id}>
                <div className="audio-cue-editor-row">
                  <Icon size={19} />
                  <strong>{button.label}</strong>
                  <div className="audio-row-actions">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={index === 0}
                      aria-label={`Move ${button.label} up`}
                      onClick={() =>
                        setDraft(moveItem(draft, index, index - 1))
                      }
                    >
                      <ArrowUp size={15} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={index === draft.length - 1}
                      aria-label={`Move ${button.label} down`}
                      onClick={() =>
                        setDraft(moveItem(draft, index, index + 1))
                      }
                    >
                      <ArrowDown size={15} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${button.label}`}
                      onClick={() =>
                        setDraft(draft.filter((item) => item.id !== button.id))
                      }
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>
                <details
                  className="audio-track-options"
                  open={
                    button.builtin === null && !button.mediaId
                      ? true
                      : undefined
                  }
                >
                  <summary>Button settings</summary>
                  <div className="form-grid">
                    <Field label="Button label">
                      <input
                        value={button.label}
                        required
                        maxLength={60}
                        onChange={(event) =>
                          patch(button.id, { label: event.target.value })
                        }
                      />
                    </Field>
                    <AudioSelect
                      assets={assets}
                      label="Assigned audio"
                      value={button.mediaId}
                      onChange={(mediaId) => patch(button.id, { mediaId })}
                      placeholder={
                        button.builtin
                          ? "Use default cue"
                          : "Choose a recording"
                      }
                    />
                    <Field label="Button color">
                      <input
                        type="color"
                        value={button.color}
                        onChange={(event) =>
                          patch(button.id, { color: event.target.value })
                        }
                      />
                    </Field>
                    <Field label="Button icon">
                      <select
                        value={button.icon}
                        onChange={(event) =>
                          patch(button.id, {
                            icon: event.target.value as SoundButton["icon"],
                          })
                        }
                      >
                        {effectIcons.map((icon) => (
                          <option value={icon} key={icon}>
                            {icon}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <VolumeSlider
                    label="Playback volume"
                    value={button.volume}
                    onChange={(volume) => patch(button.id, { volume })}
                  />
                  <label className="audio-check">
                    <input
                      type="checkbox"
                      checked={button.loop}
                      onChange={(event) =>
                        patch(button.id, { loop: event.target.checked })
                      }
                    />{" "}
                    Loop until stopped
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

function Soundboard({
  eventId,
  data,
  assets,
}: {
  eventId: string;
  data?: EventAudioData;
  assets: AudioAsset[];
}) {
  const effects = useMixer((mixer) => mixer.effects);
  const [editing, setEditing] = useState(false);
  const buttons = data?.soundboard ?? fallback;
  return (
    <section className="audio-workstation-panel audio-soundboard">
      <div className="audio-workstation-heading">
        <h3>Quick Sound Effects</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setEditing(true)}
          disabled={!eventId || !data}
        >
          <Settings2 size={16} /> Customize
        </Button>
      </div>
      <div className="audio-pad-grid">
        {buttons.map((button) => {
          const Icon = icons[button.icon];
          const key = `board:${eventId}:${button.id}`;
          const active = effects.includes(key);
          const defaults = audioMixer.settings;
          const global =
            button.builtin === "correct"
              ? defaults.correctSoundId
              : button.builtin === "incorrect"
                ? defaults.incorrectSoundId
                : button.builtin === "countdown"
                  ? defaults.countdownSoundId
                  : button.builtin === "time-up"
                    ? defaults.timeUpSoundId
                    : button.builtin === "game-start"
                      ? defaults.startSoundId
                      : button.builtin === "victory"
                        ? defaults.winnerSoundId
                        : null;
          const mediaId = button.mediaId ?? global;
          const asset = mediaId
            ? assets.find((item) => item.id === mediaId)
            : undefined;
          return (
            <button
              key={button.id}
              type="button"
              className="audio-pad"
              aria-pressed={active}
              aria-label={active ? `Stop ${button.label}` : button.label}
              disabled={!mediaId && !button.builtin}
              style={{ "--pad-color": button.color } as CSSProperties}
              onClick={() => {
                if (active) audioMixer.stopEffect(key);
                else if (mediaId || button.builtin)
                  audioMixer.effect(key, {
                    name: button.label,
                    url: mediaId
                      ? audioUrl(mediaId, asset?.checksum)
                      : effectUrl(button.builtin!),
                    volume: button.volume,
                    loop: button.loop,
                  });
              }}
            >
              {active ? <Square size={21} /> : <Icon size={22} />}
              <span>{button.label}</span>
            </button>
          );
        })}
        {!buttons.length && <p>Use Customize to add a soundboard button.</p>}
      </div>
      {editing && (
        <SoundboardEditor
          eventId={eventId}
          buttons={buttons}
          assets={assets}
          onClose={() => setEditing(false)}
        />
      )}
    </section>
  );
}

function RaffleControls({
  presets,
  assets,
}: {
  presets: RafflePreset[];
  assets: AudioAsset[];
}) {
  const [tier, setTier] = useState<RafflePreset["tier"]>("minor");
  const override = useMixer((mixer) => mixer.override);
  const rolling = useMixer((mixer) =>
    mixer.effects.includes("raffle:drumroll"),
  );
  const preset = presets.find((item) => item.tier === tier);
  const fade = preset?.fade ?? audioMixer.settings.fadeDuration;
  const recording = (id: string | null | undefined, kind: string) =>
    id
      ? audioUrl(id, assets.find((item) => item.id === id)?.checksum)
      : effectUrl(kind);
  return (
    <details className="audio-workstation-panel audio-raffle">
      <summary>
        <Trophy size={17} /> Raffle audio
      </summary>
      <Field label="Prize tier">
        <select
          value={tier}
          onChange={(event) =>
            setTier(event.target.value as RafflePreset["tier"])
          }
        >
          {levels.map((item) => (
            <option value={item} key={item}>
              {item.charAt(0).toUpperCase() + item.slice(1)} prize
            </option>
          ))}
        </select>
      </Field>
      <div className="audio-quick-actions">
        <Button variant="outline" onClick={() => audioMixer.fade(0, fade)}>
          Fade current music
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            audioMixer.stopEffects("raffle:");
            audioMixer.temporaryMusic("raffle", {
              url: recording(preset?.suspenseId, "suspense"),
              name: "Raffle suspense",
              start: 0,
              end: null,
              volume: 1,
              loop: true,
              fadeIn: fade,
            });
          }}
        >
          Start suspense
        </Button>
        <Button
          variant="outline"
          aria-pressed={rolling}
          onClick={() =>
            rolling
              ? audioMixer.stopEffect("raffle:drumroll")
              : audioMixer.effect("raffle:drumroll", {
                  name: "Drumroll",
                  url: recording(preset?.drumrollId, "drumroll"),
                  loop: true,
                })
          }
        >
          {rolling ? "Stop drumroll" : "Start drumroll"}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            audioMixer.stopEffect("raffle:drumroll");
            if (override === "raffle") audioMixer.fade(0, fade);
            audioMixer.effect("raffle:celebrate", {
              name: "Winner celebration",
              url: recording(preset?.celebrationId, "victory"),
            });
          }}
        >
          Announce winner
        </Button>
        <Button
          className="audio-resume"
          disabled={override !== "raffle"}
          onClick={() => {
            audioMixer.stopEffect("raffle:drumroll");
            audioMixer.restoreMusic("raffle", true);
          }}
        >
          Resume previous music
        </Button>
      </div>
    </details>
  );
}

function BackgroundDeck() {
  const { playlist, index, mode, status, name, position, duration, override } =
    useMixer();
  const track = playlist?.tracks[index];
  const playing = status === "playing" || status === "loading";
  const disabled = !track && !name;
  const length = playlist?.tracks.length ?? 0;
  return (
    <section className="audio-workstation-panel audio-deck">
      <div className="audio-workstation-heading">
        <h3>Background music</h3>
        <span className="audio-status" data-state={status}>
          {status}
        </span>
      </div>
      <div className="audio-now-playing">
        <div className="audio-now-icon">
          <Music2 size={26} />
        </div>
        <div>
          <h2>{name || track?.media.name || "No track queued"}</h2>
          <p>
            {override === "raffle"
              ? "Raffle cue"
              : override === "game"
                ? "Game background"
                : track
                  ? track.media.category
                  : "Choose an event playlist to cue music."}
          </p>
        </div>
      </div>
      <div className="audio-seek">
        <input
          type="range"
          aria-label="Playback progress"
          min={0}
          max={duration || 1}
          step={0.01}
          value={Math.min(position, duration)}
          disabled={!duration}
          style={
            {
              "--seek-progress": `${duration ? (position / duration) * 100 : 0}%`,
            } as CSSProperties
          }
          onChange={(event) => audioMixer.seek(Number(event.target.value))}
        />
        <div>
          <span>{timecode(position)}</span>
          <span>{timecode(duration || track?.media.duration || 0)}</span>
        </div>
      </div>
      <div className="audio-transport">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous track"
          disabled={!length || (index === 0 && mode !== "playlist")}
          onClick={() => audioMixer.move(-1)}
        >
          <SkipBack size={20} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Stop music"
          disabled={!name}
          onClick={() => audioMixer.stopMusic()}
        >
          <Square size={18} />
        </Button>
        <Button
          className="audio-play"
          size="icon"
          aria-label={playing ? "Pause music" : "Play music"}
          disabled={disabled}
          onClick={() => audioMixer.toggleMusic()}
        >
          {playing ? <Pause size={23} /> : <Play size={23} />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next track"
          disabled={!length || (index === length - 1 && mode !== "playlist")}
          onClick={() => audioMixer.move(1)}
        >
          <SkipForward size={20} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Shuffle"
          aria-pressed={mode === "shuffle"}
          disabled={!length}
          onClick={() =>
            audioMixer.mode(
              mode === "shuffle"
                ? playlist?.mode === "shuffle"
                  ? "once"
                  : (playlist?.mode ?? "once")
                : "shuffle",
            )
          }
        >
          <Shuffle size={19} />
        </Button>
      </div>
      <div className="audio-deck-options">
        <div className="audio-fade-controls">
          <Button
            variant="outline"
            size="sm"
            disabled={!name}
            onClick={() => audioMixer.fade(0)}
          >
            Fade out
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => audioMixer.fade(1)}
          >
            Fade in
          </Button>
        </div>
        <label className="audio-mode">
          <Repeat2 size={17} />
          <select
            aria-label="Live playback mode"
            value={mode}
            disabled={!length}
            onChange={(event) =>
              audioMixer.mode(event.target.value as Playlist["mode"])
            }
          >
            {Object.entries(playlistModes).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}

function MixerLevels() {
  const {
    master,
    musicVolume,
    effectsVolume,
    questionVolume,
    muted,
    questionStatus,
  } = useMixer();
  return (
    <section className="audio-workstation-panel audio-levels">
      <div className="audio-workstation-heading">
        <h3>Mixer</h3>
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={muted}
          onClick={() => audioMixer.toggleMute()}
        >
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          {muted ? "Unmute" : "Mute"}
        </Button>
      </div>
      <VolumeSlider
        label="Master volume"
        value={master}
        onChange={(value) => audioMixer.level("master", value)}
      />
      <VolumeSlider
        label="Music volume"
        value={musicVolume}
        onChange={(value) => audioMixer.level("musicVolume", value)}
      />
      <VolumeSlider
        label="Question audio volume"
        value={questionVolume}
        onChange={(value) => audioMixer.level("questionVolume", value)}
      />
      <VolumeSlider
        label="Sound effects volume"
        value={effectsVolume}
        onChange={(value) => audioMixer.level("effectsVolume", value)}
      />
      {questionStatus !== "standby" && (
        <div className="audio-channel-status">
          <span>Question audio</span>
          <span className="audio-status" data-state={questionStatus}>
            {questionStatus}
          </span>
        </div>
      )}
    </section>
  );
}

function LiveQueue({
  playlist,
  index,
}: {
  playlist: Playlist | null;
  index: number;
}) {
  return (
    <section className="audio-workstation-panel audio-live-queue">
      <div className="audio-workstation-heading">
        <h3>
          <ListMusic size={18} /> Event playlist
        </h3>
        {playlist && (
          <small>
            {playlist.tracks.length}{" "}
            {playlist.tracks.length === 1 ? "track" : "tracks"}
          </small>
        )}
      </div>
      {playlist?.tracks.length ? (
        <ol>
          {playlist.tracks.map((track, trackIndex) => (
            <li key={track.id}>
              <button
                type="button"
                className={index === trackIndex ? "audio-queue-selected" : ""}
                onClick={() => audioMixer.playTrack(trackIndex)}
              >
                <Play size={15} />
                <span>
                  <strong>{track.media.name}</strong>
                  <small>
                    {track.manualCue ? "Manual cue" : track.media.category}
                  </small>
                </span>
                <span>
                  {timecode(
                    track.end === null
                      ? track.media.duration
                      : track.end - track.start,
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p>
          {playlist
            ? "Add tracks in Event Playlists."
            : "Select a playlist to view its cues."}
        </p>
      )}
    </section>
  );
}

export function LiveAudio({
  events,
  eventId,
  change,
  data,
  assets,
  playlist,
  choose,
}: {
  events: AudioEvent[];
  eventId: string;
  change: (id: string) => void;
  data?: EventAudioData;
  assets: AudioAsset[];
  playlist: Playlist | null;
  choose: (id: string) => void;
}) {
  const index = useMixer((mixer) => mixer.index);
  const error = useMixer((mixer) => mixer.error);
  return (
    <div className="audio-workstation">
      <div className="audio-console-head">
        <div className="audio-console-title">
          <span>
            <AudioLines size={22} />
          </span>
          <div>
            <h2>Live Audio Controller</h2>
            <p>
              {events.find((event) => event.id === eventId)?.name ??
                "No active event"}
            </p>
          </div>
        </div>
        <Button
          variant="destructive"
          className="audio-emergency"
          onClick={() => audioMixer.stopAll()}
        >
          <Square size={17} /> Stop All Audio
        </Button>
      </div>
      <div className="audio-live-selectors">
        <EventSelector events={events} value={eventId} change={change} />
        <Field label="Active playlist">
          <select
            value={playlist?.id ?? ""}
            onChange={(event) => choose(event.target.value)}
          >
            <option value="">Choose a playlist</option>
            {data?.playlists.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {error && (
        <div className="audio-playback-error" role="alert">
          <span>{error}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => audioMixer.retry()}
          >
            Enable sound
          </Button>
        </div>
      )}
      <div className="audio-console-grid">
        <div className="audio-console-column">
          <BackgroundDeck />
          <Soundboard
            key={eventId}
            eventId={eventId}
            data={data}
            assets={assets}
          />
        </div>
        <div className="audio-console-column">
          <MixerLevels />
          <LiveQueue playlist={playlist} index={index} />
          <RaffleControls
            key={eventId}
            presets={data?.raffle ?? []}
            assets={assets}
          />
        </div>
      </div>
    </div>
  );
}

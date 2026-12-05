import { create } from "zustand";
import { io, type Socket } from "socket.io-client";
import {
  audioUrl,
  type Playlist,
} from "../../../../packages/shared/src/event-audio";
import {
  soundSettings,
  type SoundSettings,
} from "../../../../packages/shared/src/sound-settings";
import { effectUrl } from "./audio-effects";

type Status = "standby" | "loading" | "playing" | "paused" | "error";
type Source = {
  url: string;
  name: string;
  start: number;
  end: number | null;
  volume: number;
  channelLevel?: number;
  loop?: boolean;
  fadeIn?: number;
  fadeOut?: number;
  video?: boolean;
};
type Slot = {
  source: Source;
  audio: HTMLMediaElement;
  channel: "music" | "question" | "effect";
  wanted: boolean;
  blocked: boolean;
  position: number | null;
  token: number;
};
type Bookmark = {
  source: Source;
  position: number;
  wanted: boolean;
  index: number;
  override: MixerState["override"];
  previous: Bookmark | null;
};
type MixerState = {
  playlist: Playlist | null;
  index: number;
  mode: Playlist["mode"];
  name: string;
  status: Status;
  questionStatus: Status;
  error: string;
  position: number;
  duration: number;
  effects: string[];
  master: number;
  musicVolume: number;
  effectsVolume: number;
  questionVolume: number;
  muted: boolean;
  override: "raffle" | "game" | null;
};
const defaults = soundSettings(null);
export const useMixer = create<MixerState>(() => ({
  playlist: null,
  index: 0,
  mode: "once",
  name: "",
  status: "standby",
  questionStatus: "standby",
  error: "",
  position: 0,
  duration: 0,
  effects: [],
  master: defaults.masterVolume,
  musicVolume: defaults.musicVolume,
  effectsVolume: defaults.effectsVolume,
  questionVolume: defaults.mediaVolume,
  muted: false,
  override: null,
}));
const state = useMixer.getState;
const set = useMixer.setState;
const bound = (value: number) => Math.min(1, Math.max(0, value));
const sameRecording = (a: string, b: string) =>
  a.split("?")[0] === b.split("?")[0];

class AudioMixer {
  settings = defaults;
  private music?: Slot;
  private question?: Slot;
  private effects = new Map<string, Slot>();
  private bookmark: Bookmark | null = null;
  private questionKey = "";
  private shuffleBag: number[] = [];
  private fadeValue = 1;
  private ramp?: {
    from: number;
    to: number;
    start: number;
    duration: number;
    pause: boolean;
  };
  private ownsOutput = false;
  private locking?: Promise<boolean>;
  private socket?: Socket;
  private timer?: ReturnType<typeof setInterval>;
  private suspended = false;

  connect(refreshAssets: () => void) {
    this.suspended = false;
    const socket = io({ transports: ["websocket", "polling"] });
    this.socket = socket;
    socket.on("disconnect", () => {
      if (this.ownsOutput) {
        this.ownsOutput = false;
        this.stopAll(false);
        set({
          error:
            "Audio stopped when the host disconnected. Resume playback after GameHub reconnects.",
        });
      }
    });
    socket.on("audio-emergency-stop", () => this.stopAll(false));
    socket.on("audio-asset-changed", (id: string) => {
      this.removeAsset(id);
      refreshAssets();
    });
    return () => {
      this.stopAll(false);
      socket.removeAllListeners();
      socket.disconnect();
      this.socket = undefined;
    };
  }

  setSettings(settings: SoundSettings) {
    const previous = this.settings;
    this.settings = settings;
    const update: Partial<MixerState> = {};
    if (settings.masterVolume !== previous.masterVolume)
      update.master = settings.masterVolume;
    if (settings.musicVolume !== previous.musicVolume)
      update.musicVolume = settings.musicVolume;
    if (settings.effectsVolume !== previous.effectsVolume)
      update.effectsVolume = settings.effectsVolume;
    if (settings.mediaVolume !== previous.mediaVolume)
      update.questionVolume = settings.mediaVolume;
    set(update);
    this.mix();
    this.resumeDuckedMusic();
  }

  resetLevels() {
    set({
      master: this.settings.masterVolume,
      musicVolume: this.settings.musicVolume,
      effectsVolume: this.settings.effectsVolume,
      questionVolume: this.settings.mediaVolume,
      muted: false,
    });
    this.mix();
  }

  level(
    key: "master" | "musicVolume" | "effectsVolume" | "questionVolume",
    value: number,
  ) {
    set({ [key]: bound(value) });
    this.mix();
  }

  toggleMute() {
    set({ muted: !state().muted });
    this.mix();
  }

  arm() {
    this.suspended = false;
  }

  retry() {
    this.arm();
    set({ error: "" });
    if (this.question?.blocked) {
      this.question.blocked = false;
      this.question.wanted = true;
      void this.playSlot(this.question);
    }
    if (this.music?.blocked) this.playMusic();
  }

  private async ownOutput() {
    if (this.ownsOutput) return true;
    if (this.locking) return this.locking;
    const socket = this.socket;
    if (!socket) return false;
    const pending = socket
      .timeout(3000)
      .emitWithAck("audio-claim")
      .then(
        (claimed: unknown) =>
          claimed === true && this.socket === socket && socket.connected,
      )
      .catch(() => false);
    this.locking = pending;
    const owned = await pending;
    if (this.locking === pending) {
      this.locking = undefined;
      this.ownsOutput = owned;
    }
    return owned;
  }

  private releaseIdle() {
    if (this.music?.wanted || this.question?.wanted || this.effects.size)
      return;
    if (this.ownsOutput) this.socket?.emit("audio-release");
    this.ownsOutput = false;
    if (!this.music && !this.question && this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  private makeSlot(
    source: Source,
    channel: Slot["channel"],
    position = source.start,
  ): Slot {
    const audio = document.createElement(source.video ? "video" : "audio");
    audio.hidden = true;
    audio.dataset.audioChannel = channel;
    audio.preload = "auto";
    const slot = {
      source,
      audio,
      channel,
      wanted: true,
      blocked: false,
      position,
      token: 0,
    };
    audio.addEventListener("loadedmetadata", () => this.seekSlot(slot));
    audio.addEventListener("playing", () => {
      if (!slot.wanted || !this.active(slot)) {
        audio.pause();
        return;
      }
      this.updateStatus(slot, "playing");
      this.mix();
    });
    audio.addEventListener("waiting", () => {
      if (slot.wanted && this.active(slot) && !audio.paused)
        this.updateStatus(slot, "loading");
    });
    audio.addEventListener("ended", () => {
      if (this.active(slot) && slot.wanted) this.finished(slot);
    });
    audio.addEventListener("error", () => {
      if (this.active(slot))
        this.failed(slot, `Could not load ${source.name}.`);
    });
    audio.src = source.url;
    document.body.append(audio);
    this.timer ??= setInterval(() => this.tick(), 35);
    return slot;
  }

  private active(slot: Slot) {
    return slot.channel === "music"
      ? this.music === slot
      : slot.channel === "question"
        ? this.question === slot
        : [...this.effects.values()].includes(slot);
  }

  private dispose(slot?: Slot) {
    if (!slot) return;
    slot.wanted = false;
    slot.token++;
    slot.audio.pause();
    slot.audio.removeAttribute("src");
    slot.audio.load();
    slot.audio.remove();
  }

  private updateStatus(slot: Slot, status: Status) {
    if (slot.channel === "music") set({ status });
    if (slot.channel === "question") set({ questionStatus: status });
  }

  private failed(slot: Slot, message: string, retry = false) {
    slot.blocked = true;
    if (!retry) slot.wanted = false;
    slot.audio.pause();
    set({ error: message });
    this.updateStatus(slot, "error");
    if (slot.channel === "effect") this.finishEffect(slot);
    this.mix();
    if (slot.channel === "question") this.resumeDuckedMusic();
    this.releaseIdle();
  }

  private async playSlot(slot: Slot) {
    if (!slot.wanted || slot.blocked || !slot.audio.paused) return;
    const token = ++slot.token;
    this.updateStatus(slot, "loading");
    const owned = await this.ownOutput();
    if (
      !this.active(slot) ||
      !slot.wanted ||
      token !== slot.token ||
      this.suspended
    ) {
      this.releaseIdle();
      return;
    }
    if (!owned) {
      this.failed(
        slot,
        this.socket?.connected
          ? "Audio is controlled by another GameHub host window."
          : "GameHub is reconnecting. Try playback again when the local server is available.",
      );
      return;
    }
    if (slot.channel === "music" && this.musicShouldPause()) {
      this.updateStatus(slot, "paused");
      return;
    }
    this.seekSlot(slot);
    try {
      await slot.audio.play();
    } catch (error) {
      if (!this.active(slot) || token !== slot.token || !slot.wanted) return;
      const blocked = (error as Error).name === "NotAllowedError";
      this.failed(
        slot,
        blocked
          ? "Select Enable sound or press Play to allow audio in this browser."
          : `Could not play ${slot.source.name}.`,
        blocked,
      );
    }
  }

  private seekSlot(slot: Slot) {
    if (slot.position === null || !slot.audio.readyState) return;
    slot.audio.currentTime = Math.min(slot.position, this.limit(slot));
    slot.position = null;
  }

  private limit(slot: Slot) {
    return Math.min(
      slot.source.end ?? Infinity,
      Number.isFinite(slot.audio.duration) ? slot.audio.duration : Infinity,
    );
  }

  private questionAudible() {
    return (
      !!this.question?.wanted &&
      !this.question.blocked &&
      !this.question.audio.paused
    );
  }

  private musicShouldPause() {
    return (
      this.questionAudible() &&
      (this.settings.questionDuck === "pause" ||
        (!!this.music &&
          sameRecording(this.music.source.url, this.question!.source.url)))
    );
  }

  private mix() {
    const current = state();
    const gain = current.muted ? 0 : current.master;
    const effectDuck = [...this.effects.values()].some(
      (slot) => !slot.audio.paused,
    )
      ? this.settings.effectDuck
      : 1;
    const questionDuck =
      this.questionAudible() && this.settings.questionDuck === "reduce"
        ? this.settings.questionDuckLevel
        : 1;
    if (this.music) {
      const slot = this.music;
      const elapsed = Math.max(0, slot.audio.currentTime - slot.source.start);
      const remaining = Math.max(0, this.limit(slot) - slot.audio.currentTime);
      const fadeIn = slot.source.fadeIn
        ? bound(elapsed / slot.source.fadeIn)
        : 1;
      const fadeOut = slot.source.fadeOut
        ? bound(remaining / slot.source.fadeOut)
        : 1;
      slot.audio.volume = bound(
        gain *
          current.musicVolume *
          slot.source.volume *
          Math.min(effectDuck, questionDuck) *
          this.fadeValue *
          Math.min(fadeIn, fadeOut),
      );
      if (this.musicShouldPause() && !slot.audio.paused) {
        slot.token++;
        slot.audio.pause();
        this.updateStatus(slot, "paused");
      }
    }
    if (this.question)
      this.question.audio.volume = bound(
        gain * current.questionVolume * this.question.source.volume,
      );
    for (const slot of this.effects.values())
      slot.audio.volume = bound(
        gain *
          (slot.source.channelLevel ?? current.effectsVolume) *
          slot.source.volume,
      );
  }

  private resumeDuckedMusic() {
    if (
      this.music?.wanted &&
      !this.music.blocked &&
      this.music.audio.paused &&
      !this.musicShouldPause()
    )
      void this.playSlot(this.music);
  }

  private tick() {
    for (const slot of [this.music, this.question, ...this.effects.values()]) {
      if (
        slot?.wanted &&
        !slot.audio.paused &&
        slot.audio.currentTime >= this.limit(slot)
      )
        this.finished(slot);
    }
    if (this.ramp) {
      const { from, to, start, duration, pause } = this.ramp;
      const progress = bound((performance.now() - start) / duration);
      this.fadeValue = from + (to - from) * progress;
      if (progress === 1) {
        this.ramp = undefined;
        if (pause) this.pauseMusic();
      }
    }
    if (this.music) {
      const { audio, source } = this.music;
      const span = this.limit(this.music) - source.start;
      const duration = Number.isFinite(span) ? Math.max(0, span) : 0;
      const position = Math.max(
        0,
        (this.music.position ?? audio.currentTime) - source.start,
      );
      if (
        Math.abs(state().position - position) > 0.05 ||
        state().duration !== duration
      )
        set({ position, duration });
    }
    this.mix();
  }

  private finished(slot: Slot) {
    if (slot.source.loop) {
      slot.position = slot.source.start;
      this.seekSlot(slot);
      void this.playSlot(slot);
    } else if (slot.channel === "music") {
      this.advanceAutomatically();
    } else if (slot.channel === "question") {
      this.stopQuestion(false);
    } else {
      this.finishEffect(slot);
    }
  }

  select(playlist: Playlist | null) {
    const old = state().playlist;
    if (old?.id === playlist?.id) {
      if (old !== playlist) {
        const activeId = old?.tracks[state().index]?.id;
        const matching =
          playlist?.tracks.findIndex((track) => track.id === activeId) ?? -1;
        const index =
          matching >= 0
            ? matching
            : Math.min(
                state().index,
                Math.max(0, (playlist?.tracks.length ?? 0) - 1),
              );
        if (activeId && matching < 0 && !state().override) this.endMusic();
        set({
          playlist,
          index,
          ...(playlist?.mode !== old?.mode
            ? { mode: playlist?.mode ?? "once" }
            : {}),
        });
        if (old?.tracks.length !== playlist?.tracks.length)
          this.shuffleBag = [];
      }
      return;
    }
    this.stopMusic();
    this.shuffleBag = [];
    set({ playlist, index: 0, mode: playlist?.mode ?? "once" });
  }

  mode(mode: Playlist["mode"]) {
    this.shuffleBag = [];
    set({ mode });
  }

  playTrack(index = state().index, preserveShuffle = false) {
    const track = state().playlist?.tracks[index];
    if (!track) return;
    this.arm();
    if (!preserveShuffle) this.shuffleBag = [];
    this.bookmark = null;
    set({ index, override: null });
    this.loadMusic({
      url: audioUrl(track.mediaId, track.media.checksum),
      name: track.media.name,
      start: track.start,
      end: track.end,
      volume: track.volume,
      fadeIn: track.fadeIn ?? this.settings.fadeDuration,
      fadeOut: track.fadeOut ?? this.settings.fadeDuration,
    });
  }

  private loadMusic(source: Source, position = source.start, wanted = true) {
    this.dispose(this.music);
    for (const [key, slot] of this.effects) {
      if (sameRecording(slot.source.url, source.url))
        this.stopEffect(key, false);
    }
    this.ramp = undefined;
    this.fadeValue = 1;
    const slot = this.makeSlot(source, "music", position);
    this.music = slot;
    slot.wanted = wanted;
    set({
      name: source.name,
      status: wanted ? "loading" : "paused",
      error: "",
      position: position - source.start,
      duration: 0,
    });
    this.mix();
    if (wanted && !this.musicShouldPause()) void this.playSlot(slot);
    else this.updateStatus(slot, "paused");
  }

  private advanceAutomatically() {
    const { playlist, index, mode, override } = state();
    if (!playlist || override) {
      this.endMusic();
      return;
    }
    let next = index + 1;
    if (mode === "track") next = index;
    if (mode === "playlist") next %= playlist.tracks.length;
    if (mode === "shuffle") {
      if (!this.shuffleBag.length)
        this.shuffleBag = playlist.tracks
          .map((_, i) => i)
          .filter((i) => i !== index);
      const pick = Math.floor(Math.random() * this.shuffleBag.length);
      next = this.shuffleBag.splice(pick, 1)[0] ?? index;
    }
    const track = playlist.tracks[next];
    if (!track || track.manualCue || !playlist.autoNext) {
      this.endMusic();
      if (track) set({ index: next });
    } else {
      this.playTrack(next, true);
    }
  }

  move(delta: number) {
    const { index, playlist, mode } = state();
    const length = playlist?.tracks.length ?? 0;
    if (!length) return;
    const next = index + delta;
    const wrapped = mode === "playlist" ? (next + length) % length : next;
    this.playTrack(wrapped);
  }

  toggleMusic() {
    if (state().status === "playing" || state().status === "loading")
      this.pauseMusic();
    else this.playMusic();
  }

  playMusic() {
    this.arm();
    if (!this.music) {
      this.playTrack();
      return;
    }
    this.music.wanted = true;
    this.music.blocked = false;
    this.fadeValue = 1;
    this.ramp = undefined;
    set({ error: "" });
    this.mix();
    this.resumeDuckedMusic();
  }

  pauseMusic() {
    if (!this.music) return;
    this.music.wanted = false;
    this.music.token++;
    this.music.audio.pause();
    this.ramp = undefined;
    this.updateStatus(this.music, "paused");
    this.releaseIdle();
  }

  seek(seconds: number) {
    if (!this.music) return;
    this.music.position = this.music.source.start + Math.max(0, seconds);
    this.seekSlot(this.music);
    this.mix();
  }

  fade(to: 0 | 1, seconds = this.settings.fadeDuration) {
    if (to === 1 && (!this.music || !this.music.wanted)) {
      this.playMusic();
      this.fadeValue = 0;
    }
    if (!this.music) return;
    if (seconds === 0) {
      this.fadeValue = to;
      if (to === 0) this.pauseMusic();
    } else {
      this.ramp = {
        from: this.fadeValue,
        to,
        start: performance.now(),
        duration: seconds * 1000,
        pause: to === 0,
      };
    }
    this.mix();
  }

  private endMusic() {
    this.dispose(this.music);
    this.music = undefined;
    this.ramp = undefined;
    set({ name: "", status: "standby", position: 0, duration: 0 });
    this.releaseIdle();
  }

  stopMusic() {
    this.bookmark = null;
    set({ override: null });
    this.endMusic();
  }

  temporaryMusic(kind: "raffle" | "game", source: Source, explicit = true) {
    if (explicit) this.arm();
    if (this.suspended || (kind === "game" && state().override === "raffle"))
      return;
    if (state().override !== kind && this.music)
      this.bookmark = {
        source: this.music.source,
        position: this.music.position ?? this.music.audio.currentTime,
        wanted: this.music.wanted,
        index: state().index,
        override: state().override,
        previous: this.bookmark,
      };
    set({ override: kind });
    this.loadMusic(source);
  }

  restoreMusic(kind: "raffle" | "game", play = false) {
    if (state().override !== kind) {
      if (this.bookmark?.override === kind)
        this.bookmark = this.bookmark.previous;
      return;
    }
    const previous = this.bookmark;
    this.bookmark = previous?.previous ?? null;
    set({ override: previous?.override ?? null });
    if (previous) {
      set({ index: previous.index });
      this.loadMusic(
        previous.source,
        previous.position,
        (play || previous.wanted) && !this.suspended,
      );
    } else this.endMusic();
  }

  syncQuestion(key: string, source?: Source, position = 0, paused = false) {
    if (key === this.questionKey) {
      if (source && this.question) {
        this.question.source.volume = source.volume;
        this.mix();
      }
      return;
    }
    this.questionKey = key;
    this.stopQuestion(false, false);
    if (!source || paused || this.suspended) {
      if (source && paused) set({ questionStatus: "paused" });
      this.resumeDuckedMusic();
      this.releaseIdle();
      return;
    }
    for (const [id, slot] of this.effects) {
      if (sameRecording(slot.source.url, source.url))
        this.stopEffect(id, false);
    }
    this.question = this.makeSlot(source, "question", position);
    set({ error: "" });
    this.mix();
    void this.playSlot(this.question);
  }

  stopQuestion(resetKey = true, resume = true) {
    if (resetKey) this.questionKey = "";
    this.dispose(this.question);
    this.question = undefined;
    set({ questionStatus: "standby" });
    if (resume) {
      this.resumeDuckedMusic();
      this.releaseIdle();
    }
  }

  effect(
    key: string,
    {
      url,
      name,
      volume = 1,
      channelLevel,
      loop = false,
      explicit = true,
    }: {
      url: string;
      name: string;
      volume?: number;
      channelLevel?: number;
      loop?: boolean;
      explicit?: boolean;
    },
  ) {
    if (explicit) this.arm();
    if (this.suspended) return;
    if (
      (this.music?.wanted && sameRecording(this.music.source.url, url)) ||
      (this.question?.wanted && sameRecording(this.question.source.url, url))
    ) {
      set({ error: `${name} is already playing on another channel.` });
      return;
    }
    for (const [id, slot] of this.effects) {
      if (id === key || sameRecording(slot.source.url, url))
        this.stopEffect(id, false);
    }
    const slot = this.makeSlot(
      { url, name, start: 0, end: null, volume, channelLevel, loop },
      "effect",
    );
    this.effects.set(key, slot);
    set({ effects: [...this.effects.keys()], error: "" });
    this.mix();
    void this.playSlot(slot);
  }

  cue(key: string, kind: string, mediaId?: string | null, explicit = true) {
    this.effect(key, {
      url: mediaId ? audioUrl(mediaId) : effectUrl(kind),
      name: kind,
      explicit,
    });
  }

  private finishEffect(slot: Slot) {
    for (const [key, current] of this.effects) {
      if (slot === current) this.stopEffect(key);
    }
  }

  stopEffect(key: string, release = true) {
    this.dispose(this.effects.get(key));
    this.effects.delete(key);
    set({ effects: [...this.effects.keys()] });
    this.mix();
    if (release) this.releaseIdle();
  }

  stopEffects(prefix: string) {
    for (const key of this.effects.keys()) {
      if (key.startsWith(prefix)) this.stopEffect(key);
    }
  }

  removeAsset(id: string) {
    const url = audioUrl(id);
    const remove = (bookmark: Bookmark | null): Bookmark | null => {
      if (!bookmark) return null;
      const previous = remove(bookmark.previous);
      return sameRecording(bookmark.source.url, url)
        ? previous
        : { ...bookmark, previous };
    };
    this.bookmark = remove(this.bookmark);
    if (this.music && sameRecording(this.music.source.url, url))
      this.endMusic();
    if (this.question && sameRecording(this.question.source.url, url))
      this.stopQuestion();
    for (const [key, slot] of this.effects) {
      if (sameRecording(slot.source.url, url)) this.stopEffect(key);
    }
  }

  stopAll(announce = true) {
    this.suspended = true;
    this.stopMusic();
    this.stopQuestion(false, false);
    this.stopEffects("");
    document
      .querySelectorAll<HTMLMediaElement>("audio[controls], video[controls]")
      .forEach((preview) => preview.pause());
    this.releaseIdle();
    set({ error: "" });
    if (announce) this.socket?.emit("audio-emergency-stop");
  }
}

export const audioMixer = new AudioMixer();

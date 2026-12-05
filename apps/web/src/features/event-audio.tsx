import {
  AudioLines,
  Music2,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type {
  AudioAsset,
  AudioEvent,
} from "../../../../packages/shared/src/event-audio";
import { soundSettings } from "../../../../packages/shared/src/sound-settings";
import { ErrorBox, Loading, PageTitle } from "../components/common";
import { SectionTabs } from "../components/section-tabs";
import { Button } from "../components/ui/button";
import { api, queryClient, useData } from "../lib";
import { AudioLibrary } from "./audio-library";
import { audioMixer, useMixer } from "./audio-mixer";
import {
  EventPlaylists,
  eventAudioPath,
  type EventAudioData,
} from "./audio-playlists";
import { LiveAudio } from "./live-audio";
import { timecode } from "./audio-fields";
import "./event-audio.css";

const tabs = [
  { id: "library", label: "Audio Library" },
  { id: "playlists", label: "Event Playlists" },
  { id: "live", label: "Live Audio Controller" },
];
const storageKey = "gamehub-audio-event";
const playlistKey = (eventId: string) => `gamehub-audio-playlist:${eventId}`;

export function EventAudio() {
  const [params] = useSearchParams();
  const tab = tabs.find((item) => item.id === params.get("tab"))?.id ?? "live";
  const library = useData<{ assets: AudioAsset[]; categories: string[] }>(
    "/event-audio/library",
  );
  const events = useData<AudioEvent[]>("/event-audio/events");
  const [selection, setSelection] = useState(
    () => localStorage.getItem(storageKey) ?? "",
  );
  const eventId =
    events.data?.find((item) => item.id === selection)?.id ??
    events.data?.[0]?.id ??
    "";
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const event = useQuery({
    queryKey: [eventAudioPath(eventId)],
    queryFn: () => api<EventAudioData>(eventAudioPath(eventId)),
    enabled: !!eventId,
  });
  const chosen = playlistId ?? localStorage.getItem(playlistKey(eventId));
  const playlist =
    event.data?.playlists.find((item) => item.id === chosen) ?? null;
  useEffect(() => {
    if (tab === "live" && events.data && (!eventId || event.data))
      audioMixer.select(playlist);
    else if (event.data && useMixer.getState().playlist?.eventId === eventId) {
      const playingId = useMixer.getState().playlist?.id;
      audioMixer.select(
        event.data.playlists.find((item) => item.id === playingId) ?? null,
      );
    }
  }, [tab, eventId, event.data, events.data, playlist]);
  const changeEvent = (id: string) => {
    localStorage.setItem(storageKey, id);
    setSelection(id);
    setPlaylistId(null);
  };
  const choose = (id: string) => {
    localStorage.setItem(playlistKey(eventId), id);
    setPlaylistId(id);
    audioMixer.select(
      event.data?.playlists.find((item) => item.id === id) ?? null,
    );
  };
  return (
    <div className="event-audio-page">
      <PageTitle title="Event Audio & Playlist" />
      <SectionTabs label="Event audio" items={tabs} defaultTab="live" />
      {library.isLoading ||
      events.isLoading ||
      (tab !== "library" && event.isLoading) ? (
        <Loading />
      ) : library.error || events.error || event.error ? (
        <ErrorBox error={library.error ?? events.error ?? event.error} />
      ) : tab === "library" && library.data ? (
        <AudioLibrary library={library.data} />
      ) : tab === "playlists" ? (
        <EventPlaylists
          events={events.data ?? []}
          eventId={eventId}
          change={changeEvent}
          data={event.data}
          assets={library.data?.assets ?? []}
        />
      ) : (
        <LiveAudio
          events={events.data ?? []}
          eventId={eventId}
          change={changeEvent}
          data={event.data}
          assets={library.data?.assets ?? []}
          playlist={playlist}
          choose={choose}
        />
      )}
    </div>
  );
}

export function AudioRuntime({ settings }: { settings: unknown }) {
  const location = useLocation();
  const live =
    location.pathname === "/event-audio" &&
    !["library", "playlists"].includes(
      new URLSearchParams(location.search).get("tab") ?? "",
    );
  const config = soundSettings(settings);
  const {
    name,
    status,
    effects,
    questionStatus,
    muted,
    playlist,
    index,
    position,
    error,
  } = useMixer();
  const queued = playlist?.tracks[index]?.media.name;
  const active = !!(
    name ||
    queued ||
    effects.length ||
    questionStatus !== "standby"
  );
  useEffect(
    () =>
      audioMixer.connect(() => {
        void queryClient.invalidateQueries();
      }),
    [],
  );
  useEffect(() => {
    audioMixer.setSettings(soundSettings(settings));
  }, [settings]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (event.target as HTMLElement)?.closest(
          'input,select,textarea,button,[contenteditable],[role="dialog"]',
        )
      )
        return;
      const pressed = event.key === " " ? "space" : event.key.toLowerCase();
      const action =
        pressed === config.audioStopShortcut.toLowerCase()
          ? () => audioMixer.stopAll()
          : live && pressed === config.audioPlayShortcut.toLowerCase()
            ? () => audioMixer.toggleMusic()
            : live && pressed === config.audioNextShortcut.toLowerCase()
              ? () => audioMixer.move(1)
              : null;
      if (action) {
        event.preventDefault();
        action();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    config.audioPlayShortcut,
    config.audioNextShortcut,
    config.audioStopShortcut,
    live,
  ]);
  if (live || (!active && !error)) return null;
  const playing = status === "playing" || status === "loading";
  return (
    <div className="audio-mini" aria-label="Mini audio player">
      <Link
        className="audio-mini-track"
        to="/event-audio?tab=live"
        aria-label="Open Live Audio Controller"
      >
        <span className="audio-mini-icon">
          {name || queued ? <Music2 size={19} /> : <AudioLines size={19} />}
        </span>
        <span>
          <strong>
            {name ||
              queued ||
              (questionStatus !== "standby"
                ? "Game question audio"
                : "Event audio")}
          </strong>
          <small>
            {error ||
              (name || queued
                ? `${status} · ${timecode(position)}`
                : questionStatus !== "standby"
                  ? questionStatus
                  : "Sound effects")}
          </small>
        </span>
      </Link>
      <div className="audio-mini-actions">
        <Button
          size="icon"
          variant="ghost"
          disabled={!name && !queued}
          aria-label={playing ? "Pause music" : "Play music"}
          onClick={() => audioMixer.toggleMusic()}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label={muted ? "Unmute mixer" : "Mute mixer"}
          onClick={() => audioMixer.toggleMute()}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </Button>
        <Button
          size="icon"
          variant="destructive"
          aria-label="Stop All Audio"
          title="Stop All Audio"
          onClick={() => audioMixer.stopAll()}
        >
          <Square size={16} />
        </Button>
      </div>
    </div>
  );
}

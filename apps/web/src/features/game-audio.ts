import { useEffect, useRef } from "react";
import type { SessionState } from "../../../../packages/shared/src";
import {
  audioUrl,
  type GameSoundKey,
} from "../../../../packages/shared/src/event-audio";
import { audioMixer } from "./audio-mixer";

const cueKeys: Record<string, GameSoundKey> = {
  correct: "correctSoundId",
  incorrect: "incorrectSoundId",
  "game-start": "startSoundId",
  countdown: "countdownSoundId",
  "time-up": "timeUpSoundId",
  round: "roundSoundId",
  victory: "winnerSoundId",
  applause: "winnerSoundId",
};

export function useGameAudio(
  session: SessionState | undefined,
  sessionId: string | undefined,
  enabled: boolean,
  connected: boolean,
  picker: boolean,
) {
  const seen = useRef("");
  const warning = useRef("");
  const lastMusic = useRef("");
  const key = `game:${sessionId}:`;

  useEffect(() => {
    if (!session || !sessionId || picker) return;
    const { config, media, status, screen } = session;
    const canPlay = connected && enabled && !media.muted;
    const musicId =
      canPlay && status === "playing" && screen !== "standby"
        ? config.backgroundMusicId
        : null;
    const signature = musicId ? `${musicId}:${config.backgroundVolume}` : "";
    if (signature !== lastMusic.current) {
      lastMusic.current = signature;
      if (musicId)
        audioMixer.temporaryMusic(
          "game",
          {
            url: audioUrl(musicId),
            name: "Game background music",
            start: 0,
            end: null,
            volume: config.backgroundVolume,
            loop: true,
          },
          false,
        );
      else audioMixer.restoreMusic("game");
    }

    const recording = session.questions[session.index]?.media.find(
      (item) => item.role === "question" && /^(audio|video)\//.test(item.mime),
    );
    const questionActive =
      recording &&
      canPlay &&
      status === "playing" &&
      media.status !== "stopped";
    if (questionActive && recording) {
      const performance = session.performance;
      const end = performance
        ? Math.min(
            recording.end ?? Infinity,
            performance.stage === "listening"
              ? (session.questions[session.index]?.metadata.stopTime ??
                  Infinity)
              : Infinity,
          )
        : Math.min(
            recording.end ?? Infinity,
            recording.start + config.clipDuration,
          );
      const now = Date.now();
      const position =
        recording.start +
        media.position +
        (media.status === "playing"
          ? Math.max(0, now - media.changedAt) / 1000
          : 0);
      const volume =
        recording.volume *
        (audioMixer.settings.mediaVolume
          ? config.volume / audioMixer.settings.mediaVolume
          : config.volume || 1);
      audioMixer.syncQuestion(
        `${sessionId}:${session.index}:${recording.id}:${media.changedAt}:${media.status}`,
        position < end
          ? {
              url: audioUrl(recording.id),
              name: "Game question audio",
              start: recording.start,
              end: Number.isFinite(end) ? end : null,
              volume,
              video: recording.mime.startsWith("video/"),
            }
          : undefined,
        position,
        media.status === "paused",
      );
    } else audioMixer.syncQuestion("");

    if (!canPlay || !config.sound) audioMixer.stopEffects(key);
    const cue = session.cue;
    if (!cue) return;
    const cueId = `${sessionId}:${cue.id ?? `${cue.at}:${cue.kind}`}`;
    if (seen.current === cueId) return;
    seen.current = cueId;
    if (!canPlay || Date.now() - cue.at > 2500) return;
    const stored = `gamehub-game-audio:${sessionId}`;
    if (sessionStorage.getItem(stored) === cueId) return;
    sessionStorage.setItem(stored, cueId);
    if (cue.kind === "stop") audioMixer.stopEffects(key);
    else if (config.sound) {
      const selected = cueKeys[cue.kind];
      audioMixer.stopEffect(`${key}cue`);
      audioMixer.cue(
        `${key}cue`,
        cue.kind,
        selected ? config[selected] : null,
        false,
      );
    }
  }, [session, sessionId, enabled, connected, picker, key]);

  useEffect(() => {
    const deadline = session?.timer.deadline;
    const config = session?.config;
    if (
      !deadline ||
      !config?.sound ||
      !config.warningSeconds ||
      !enabled ||
      !connected ||
      session?.media.muted ||
      picker
    )
      return;
    const tick = () => {
      const remaining = deadline - Date.now();
      const signature = `${sessionId}:${deadline}`;
      if (
        remaining > 0 &&
        remaining <= config.warningSeconds * 1000 &&
        warning.current !== signature
      ) {
        warning.current = signature;
        audioMixer.cue(
          `${key}warning`,
          "countdown",
          config.countdownSoundId,
          false,
        );
      }
    };
    tick();
    const timer = setInterval(tick, 150);
    return () => clearInterval(timer);
  }, [
    session?.timer.deadline,
    session?.config,
    session?.media.muted,
    sessionId,
    enabled,
    connected,
    picker,
    key,
  ]);

  useEffect(
    () => () => {
      lastMusic.current = "";
      audioMixer.stopQuestion();
      audioMixer.stopEffects(key);
      audioMixer.restoreMusic("game");
    },
    [key],
  );
}

import type { GameConfig, GameId } from "./index";
type Option = {
  key: keyof GameConfig;
  label: string;
  min: number;
  max: number;
};
const option = (
  key: keyof GameConfig,
  label: string,
  min = 0,
  max = 10000,
): Option => ({ key, label, min, max });
const points = option("points", "Points per correct answer");
export const gameOptionFields: Record<GameId, Option[]> = {
  "family-feud": [
    option("maxStrikes", "Maximum strikes", 1, 10),
    option("multiplier", "Round multiplier", 1, 10),
  ],
  "pinoy-henyo": [points],
  "name-the-tune": [points, option("clipDuration", "Playback seconds", 1, 600)],
  "guess-the-voice": [
    points,
    option("clipDuration", "Playback seconds", 1, 600),
  ],
  "guess-the-song": [
    points,
    option("clipDuration", "Playback seconds", 1, 600),
  ],
  "sing-it-guess-it": [
    option("lyricsPoints", "Points for correct lyrics"),
    option("titlePoints", "Points for correct song title"),
  ],
  "guess-the-movie": [
    points,
    option("clipDuration", "Playback seconds", 1, 600),
  ],
  "flip-card-challenge": [points],
};

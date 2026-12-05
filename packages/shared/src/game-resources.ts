import { z } from "zod";
import { questionSchema, type GameId } from "./index";

export const resourceDefinitions = {
  "family-feud": {
    prompt: "Survey question",
    answer: "Answer",
    category: true,
    media: null,
    options: ["roundMultiplier"],
  },
  "pinoy-henyo": {
    prompt: null,
    answer: "Secret word",
    category: true,
    media: null,
    options: [],
  },
  "name-the-tune": {
    prompt: null,
    answer: "Source title",
    category: false,
    media: "audio",
    options: ["sourceType", "start", "end"],
  },
  "guess-the-voice": {
    prompt: null,
    answer: "Personality name",
    category: false,
    media: "audio",
    options: ["recordingType", "start", "end"],
  },
  "guess-the-song": {
    prompt: null,
    answer: "Song title",
    category: false,
    media: "audio",
    options: ["artist", "start", "end"],
  },
  "sing-it-guess-it": {
    prompt: null,
    answer: "Missing lyrics",
    category: false,
    media: "audio",
    options: [
      "artist",
      "start",
      "continuationTime",
      "answerTimeLimit",
      "fullLyrics",
    ],
  },
  "guess-the-movie": {
    prompt: "Text clue",
    answer: "Movie title",
    category: false,
    media: "movie",
    options: ["year", "start", "end"],
  },
  "flip-card-challenge": {
    prompt: "Question",
    answer: "Correct answer",
    category: false,
    media: null,
    options: [],
  },
} as const;
export const publicPrompts: Partial<Record<GameId, string>> = {
  "pinoy-henyo": "Secret word",
  "name-the-tune": "Name this soundtrack's source.",
  "guess-the-voice": "Who is speaking?",
  "guess-the-song": "Name this song.",
  "sing-it-guess-it": "Complete the lyrics.",
  "guess-the-movie": "Name this movie.",
};

export function resourceSchema(gameId: GameId) {
  return questionSchema.superRefine((q, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });
    if (q.gameId !== gameId)
      issue(["gameId"], "Choose the matching game type.");
    if (gameId !== "family-feud" && q.answers.length !== 1)
      issue(["answers"], "This game needs one correct answer.");
    if (gameId === "family-feud" && q.answers.length < 2)
      issue(["answers"], "Add at least two survey answers.");
    if (new Set(q.answers.map((a) => a.rank)).size !== q.answers.length)
      issue(["answers"], "Answer ranks must be unique.");
    if (gameId === "pinoy-henyo" && !q.categoryId)
      issue(["categoryId"], "Choose a category for the secret word.");
    const mediaRequired =
      resourceDefinitions[gameId].media === "audio" ||
      (gameId === "guess-the-movie" &&
        ["image", "video", "audio"].includes(String(q.metadata.mode)));
    if (mediaRequired && !q.media.some((m) => m.role === "question"))
      issue(["media"], "Choose or upload the question media.");
    if (gameId === "sing-it-guess-it") {
      if (!q.metadata.songTitle)
        issue(["metadata", "songTitle"], "Enter the song title.");
      if (!q.metadata.lyricsBefore)
        issue(["metadata", "lyricsBefore"], "Enter the visible lyrics.");
      if (
        q.metadata.stopTime == null ||
        q.metadata.stopTime <= (q.metadata.start ?? 0)
      )
        issue(
          ["metadata", "stopTime"],
          "Stop time must be after the audio start.",
        );
      if (
        q.metadata.end != null &&
        q.metadata.stopTime != null &&
        q.metadata.stopTime > q.metadata.end
      )
        issue(
          ["metadata", "stopTime"],
          "Stop time must be within the audio segment.",
        );
      if (
        q.metadata.continuationTime != null &&
        q.metadata.continuationTime < (q.metadata.start ?? 0)
      )
        issue(
          ["metadata", "continuationTime"],
          "Continuation time must be after the audio start.",
        );
    }
    if (
      gameId === "guess-the-movie" &&
      !["text", "emoji", "image", "video", "audio"].includes(
        String(q.metadata.mode ?? "text"),
      )
    )
      issue(["metadata", "mode"], "Choose a movie clue type.");
  });
}
export const questionSchemas = Object.fromEntries(
  Object.keys(resourceDefinitions).map((id) => [
    id,
    resourceSchema(id as GameId),
  ]),
) as Record<GameId, ReturnType<typeof resourceSchema>>;
export function parseGameQuestion(body: unknown) {
  const gameId = z
    .object({
      gameId: z.enum(Object.keys(resourceDefinitions) as [GameId, ...GameId[]]),
    })
    .parse(body).gameId;
  return questionSchemas[gameId].parse(body);
}

// Existing records are readable; a new session uses the validated rules of its mode.
export function isLyricsQuestion(q: { metadata: Record<string, any> }) {
  return (
    typeof q.metadata.lyricsBefore === "string" &&
    typeof q.metadata.stopTime === "number"
  );
}
export function resourceTitle(q: {
  gameId: string;
  text: string;
  metadata?: Record<string, any>;
  answers?: { text: string }[];
}) {
  if (q.gameId === "sing-it-guess-it")
    return String(q.metadata?.songTitle ?? q.answers?.[0]?.text ?? q.text);
  return [
    "name-the-tune",
    "guess-the-voice",
    "guess-the-song",
    "pinoy-henyo",
  ].includes(q.gameId)
    ? (q.answers?.[0]?.text ?? q.text)
    : q.text;
}

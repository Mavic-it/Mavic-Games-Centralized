import { BookOpen, Check, ChevronRight } from "lucide-react";
import { gameModules } from "../../../../packages/shared/src/games";
import {
  registry,
  type GameId,
  type SessionState,
} from "../../../../packages/shared/src";
import { Modal } from "../components/common";

const steps: Record<GameId, { title: string; text: string }[]> = {
  "family-feud": [
    {
      title: "Face-off",
      text: "Choose the active team, then use Play or Pass after the face-off.",
    },
    {
      title: "Answers & strikes",
      text: "Reveal matched answers to build the round bank. Mark wrong answers as strikes.",
    },
    {
      title: "Resolve a steal",
      text: "Use Start steal to hand play to the other team, then mark the steal correct or failed.",
    },
    {
      title: "Award & continue",
      text: "Award the round bank once, then move to the next question.",
    },
  ],
  "pinoy-henyo": [
    {
      title: "Choose roles",
      text: "Choose a guesser and responder. The guesser faces away from the audience screen.",
    },
    {
      title: "Start the timer",
      text: "Show the secret word to the audience and responder, then start the timer.",
    },
    {
      title: "Respond & judge",
      text: "Use Oo, Hindi or Pwede while the guesser plays. Mark the answer when the turn ends.",
    },
    {
      title: "Next turn",
      text: "Use Next player to rotate roles, or Next question for a new word.",
    },
  ],
  "name-the-tune": [
    {
      title: "Choose who answers",
      text: "Select the player or team answering this question in the scoreboard.",
    },
    {
      title: "Play the clue",
      text: "Play the local soundtrack clip through the audience projection.",
    },
    {
      title: "Judge the answer",
      text: "Mark the answer correct or incorrect once. Use the private answer as your reference.",
    },
    {
      title: "Reveal & continue",
      text: "Reveal the source or answer image, then choose Next question.",
    },
  ],
  "guess-the-voice": [
    {
      title: "Choose who answers",
      text: "Select the active player or team in the scoreboard.",
    },
    {
      title: "Play the voice",
      text: "Play the recording without revealing the personality's name.",
    },
    {
      title: "Judge the answer",
      text: "Compare the answer with the host reference and mark it once.",
    },
    {
      title: "Reveal & continue",
      text: "Reveal the personality or image, then move to the next recording.",
    },
  ],
  "guess-the-song": [
    {
      title: "Choose who answers",
      text: "Select the active player or team in the scoreboard.",
    },
    {
      title: "Play the song",
      text: "Play the selected clip and let the player identify the song.",
    },
    {
      title: "Judge the answer",
      text: "Mark the answer correct or incorrect using the selected game mode.",
    },
    {
      title: "Reveal & continue",
      text: "Reveal the title or artist, then choose Next question.",
    },
  ],
  "sing-it-guess-it": [
    {
      title: "Play to the cutoff",
      text: "Play the song. Playback stops at the question's saved cutoff.",
    },
    {
      title: "Listen to the lyrics",
      text: "Let the singer continue the missing section while the answer timer runs.",
    },
    {
      title: "Judge each part",
      text: "Judge lyrics and, when enabled, the song title separately.",
    },
    {
      title: "Reveal & resume",
      text: "Reveal the missing lyrics or title, resume the song, then move on.",
    },
  ],
  "guess-the-movie": [
    {
      title: "Choose who answers",
      text: "Select the active player or team in the scoreboard.",
    },
    {
      title: "Present the clue",
      text: "Read the text, show the image, or play the movie's audio/video clue.",
    },
    {
      title: "Judge the answer",
      text: "Mark the answer once, using the private movie title as your reference.",
    },
    {
      title: "Reveal & continue",
      text: "Reveal the title or poster, then move to the next clue.",
    },
  ],
  "flip-card-challenge": [
    {
      title: "Choose a card",
      text: "Choose an available numbered card from the board.",
    },
    {
      title: "Ask the question",
      text: "Select who answers, then read the question and start its timer if needed.",
    },
    {
      title: "Judge & reveal",
      text: "Mark the answer once. Completed cards stay unavailable until the board is reset.",
    },
    {
      title: "Return to the board",
      text: "Show board to choose another card, or move to the next question.",
    },
  ],
};
export function modeLabel(mode: string) {
  return (
    (
      {
        lyrics: "Complete the lyrics",
        "lyrics-and-title": "Lyrics and song title",
        pairs: "Pairs",
        teams: "Teams",
        title: "Song title",
        artist: "Artist",
        both: "Title and artist",
        original: "Original voices",
        impersonation: "Impersonations",
        soundtrack: "Identify the soundtrack",
        numbered: "Numbered cards",
        category: "By category",
        difficulty: "By difficulty",
        random: "Random cards",
        text: "Text clues",
        image: "Image clues",
        audio: "Audio clues",
        video: "Video clues",
      } as Record<string, string>
    )[mode] ?? mode.replaceAll("-", " ")
  );
}
export function GameGuide({
  gameId,
  onClose,
}: {
  gameId: GameId;
  onClose: () => void;
}) {
  return (
    <Modal
      title={`How to play ${registry[gameId].title}`}
      onClose={onClose}
      className="game-guide-modal"
    >
      <p className="game-guide-intro">{gameModules[gameId].rules}</p>
      <ol className="game-guide-steps">
        {steps[gameId].map((step, i) => (
          <li key={step.title}>
            <span>{i + 1}</span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Modal>
  );
}
export function RoundFlow({ state: s }: { state: SessionState }) {
  const q = s.questions[s.index];
  const done = !!s.outcomes[q?.id];
  let current = done ? 3 : 1;
  if (s.gameId === "family-feud")
    current =
      s.roundAwarded || s.phase === "award"
        ? 3
        : s.phase === "steal"
          ? 2
          : s.phase === "play" || s.tiles.length
            ? 1
            : 0;
  if (s.gameId === "flip-card-challenge")
    current = s.screen === "board" ? 0 : done ? 3 : 1;
  if (s.gameId === "sing-it-guess-it" && s.performance)
    current =
      s.performance.stage === "listening"
        ? 0
        : done
          ? 3
          : s.performance.lyricsOutcome
            ? 2
            : 1;
  if (s.gameId === "pinoy-henyo")
    current = done
      ? 3
      : !s.henyo?.guesserId || !s.henyo?.responderId
        ? 0
        : s.timer.deadline
          ? 2
          : 1;
  const flow = steps[s.gameId];
  return (
    <section className="round-flow" aria-label="Round flow">
      <div>
        <span>
          <BookOpen size={15} />
          {s.status === "paused" ? "Game paused" : "Your next step"}
        </span>
        <p>
          {s.status === "paused"
            ? "Resume the game when everyone is ready."
            : flow[current].text}
        </p>
      </div>
      <ol>
        {flow.map((step, i) => (
          <li
            key={step.title}
            aria-current={i === current ? "step" : undefined}
            className={i < current ? "done" : ""}
          >
            <span>{i < current ? <Check size={12} /> : i + 1}</span>
            <strong>{step.title}</strong>
            {i < flow.length - 1 && <ChevronRight size={12} />}
          </li>
        ))}
      </ol>
    </section>
  );
}

import { useEffect, useId, useRef, useState } from "react";
import { Gamepad2, ShieldCheck } from "lucide-react";
import { registry, type GameId } from "../../../../packages/shared/src";
import {
  publicPrompts,
  questionSchemas,
  isLyricsQuestion,
} from "../../../../packages/shared/src/game-resources";
import { resourceForms } from "../games/resource-forms";
import { ErrorBox, Field, Modal, ModalActions } from "../components/common";
import { act, send, useData } from "../lib";
const blank = (gameId: GameId) => ({
  gameId,
  text: publicPrompts[gameId] ?? "",
  categoryId: null,
  clue: "",
  explanation: "",
  points: 10,
  timer: null,
  difficulty: "medium",
  metadata: {},
  archived: false,
  answers: Array.from({ length: gameId === "family-feud" ? 2 : 1 }, (_, i) => ({
    text: "",
    alternatives: [],
    rank: i + 1,
    points: 10,
  })),
  media: [],
});
export function cleanQuestion(q: any) {
  return {
    gameId: q.gameId,
    text: q.text,
    categoryId: q.categoryId ?? null,
    clue: q.clue ?? "",
    explanation: q.explanation ?? "",
    points: q.points ?? 10,
    timer: q.timer ?? null,
    difficulty: q.difficulty ?? "medium",
    metadata: q.metadata ?? {},
    archived: q.archived ?? false,
    answers: q.answers.map((a: any) => ({
      text: a.text,
      alternatives: a.alternatives,
      rank: a.rank,
      points: a.points,
    })),
    media: q.media.map((m: any) => ({ mediaId: m.mediaId, role: m.role })),
  };
}
function editorDraft(question: any, initialGame?: GameId) {
  if (!question) return blank(initialGame ?? "flip-card-challenge");
  const q = cleanQuestion(question);
  if (q.gameId === "sing-it-guess-it" && !isLyricsQuestion(q))
    return {
      ...q,
      metadata: {
        ...q.metadata,
        songTitle: q.metadata.songTitle ?? q.answers[0]?.text ?? "",
      },
      answers: [{ ...q.answers[0], text: "", alternatives: [] }],
    };
  return q;
}
export function QuestionEditor({
  question,
  initialGame,
  onClose,
}: {
  question: any;
  initialGame?: GameId;
  onClose: () => void;
}) {
  const formId = useId();
  const errorPanel = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState<any>(() => editorDraft(question, initialGame));
  const [issues, setIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { data: categories, error } = useData("/categories");
  const Form = resourceForms[q.gameId as GameId];
  useEffect(() => {
    if (issues.length) errorPanel.current?.scrollIntoView({ block: "nearest" });
  }, [issues]);
  return (
    <Modal
      title={question ? "Edit question" : "Create question"}
      onClose={onClose}
      wide
      className="question-editor-modal"
      footer={
        <div className="question-editor-actions">
          <span>
            <ShieldCheck size={15} /> Private answer fields
          </span>
          <ModalActions
            onCancel={onClose}
            form={formId}
            submitLabel="Save question"
            busy={busy}
            disabled={!!error}
          />
        </div>
      }
    >
      <form
        id={formId}
        onSubmit={async (e) => {
          e.preventDefault();
          setIssues([]);
          const draft = {
            ...q,
            text:
              publicPrompts[q.gameId as GameId] &&
              !(
                q.gameId === "guess-the-movie" &&
                ["text", "emoji"].includes(q.metadata.mode ?? "text")
              )
                ? publicPrompts[q.gameId as GameId]
                : q.text,
          };
          const parsed = questionSchemas[q.gameId as GameId].safeParse(draft);
          if (!parsed.success) {
            setIssues(parsed.error.issues.map((i) => i.message));
            return;
          }
          setBusy(true);
          if (
            await act(
              () =>
                send(
                  question ? `/questions/${question.id}` : "/questions",
                  parsed.data,
                  question ? "PUT" : "POST",
                ),
              "Question saved",
            )
          )
            onClose();
          setBusy(false);
        }}
      >
        <div className="question-game-selector">
          <span
            className="question-game-icon"
            style={{ color: registry[q.gameId as GameId].color }}
          >
            <Gamepad2 size={26} />
          </span>
          <Field label="Game type">
            <select
              value={q.gameId}
              onChange={(e) => {
                setQ(blank(e.target.value as GameId));
                setIssues([]);
              }}
            >
              {Object.values(registry).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </Field>
          <p>Fields are tailored to the selected game.</p>
        </div>
        {error ? (
          <ErrorBox error={error} />
        ) : (
          <Form
            q={q}
            update={(key, value) =>
              setQ((current: any) => ({ ...current, [key]: value }))
            }
            categories={categories ?? []}
          />
        )}
        {!!issues.length && (
          <div role="alert" className="error-box" ref={errorPanel}>
            <ul>
              {issues.map((issue, i) => (
                <li key={i}>{issue}</li>
              ))}
            </ul>
          </div>
        )}
      </form>
    </Modal>
  );
}

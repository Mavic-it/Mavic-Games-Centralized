import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { resourceDefinitions } from "../../../../packages/shared/src/game-resources";
import type { GameId } from "../../../../packages/shared/src";
import { Field } from "../components/common";
import { Button } from "../components/ui/button";
import { MediaAssetPicker } from "../components/media-asset-picker";
import type { ReactNode } from "react";
function Section({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`question-section ${className}`}>
      <h3 className="question-section-heading">{title}</h3>
      {children}
    </section>
  );
}
export type ResourceFormProps = {
  q: any;
  update: (key: string, value: any) => void;
  categories: any[];
};
const meta = (p: ResourceFormProps, key: string, value: any) =>
  p.update("metadata", { ...p.q.metadata, [key]: value });
function Answer({ q, update }: ResourceFormProps) {
  return (
    <Field label={resourceDefinitions[q.gameId as GameId].answer}>
      <input
        required
        value={q.answers[0]?.text ?? ""}
        onChange={(e) =>
          update("answers", [
            { ...q.answers[0], text: e.target.value, rank: 1 },
          ])
        }
      />
    </Field>
  );
}
function Prompt(p: ResourceFormProps) {
  return (
    <Field
      label={resourceDefinitions[p.q.gameId as GameId].prompt ?? "Question"}
    >
      <textarea
        required
        value={p.q.text}
        onChange={(e) => p.update("text", e.target.value)}
      />
    </Field>
  );
}
function Category(p: ResourceFormProps) {
  return (
    <Field label="Category">
      <select
        required={p.q.gameId === "pinoy-henyo"}
        value={p.q.categoryId ?? ""}
        onChange={(e) => p.update("categoryId", e.target.value || null)}
      >
        <option value="">Choose category</option>
        {p.categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </Field>
  );
}
function NumericMeta(
  p: ResourceFormProps & { name: string; label: string; required?: boolean },
) {
  return (
    <Field label={p.label}>
      <input
        type="number"
        step=".01"
        min="0"
        required={p.required}
        value={p.q.metadata[p.name] ?? ""}
        onChange={(e) =>
          meta(p, p.name, e.target.value === "" ? undefined : +e.target.value)
        }
      />
    </Field>
  );
}
function Media(
  p: ResourceFormProps & {
    kind?: "audio" | "video" | "image";
    role?: "question" | "reveal";
    label?: string;
    stop?: boolean;
  },
) {
  const role = p.role ?? "question";
  return (
    <MediaAssetPicker
      label={p.label ?? "Audio file"}
      kind={p.kind ?? "audio"}
      value={p.q.media.find((m: any) => m.role === role)?.mediaId ?? null}
      onChange={(id) =>
        p.update("media", [
          ...p.q.media.filter((m: any) => m.role !== role),
          ...(id ? [{ mediaId: id, role }] : []),
        ])
      }
      onSetStop={p.stop ? (time) => meta(p, "stopTime", time) : undefined}
    />
  );
}
function Options(p: ResourceFormProps) {
  const def = resourceDefinitions[p.q.gameId as GameId];
  return (
    <details className="setup-details">
      <summary>Optional details</summary>
      <Field label="Accepted alternatives (separate with |)">
        <input
          value={p.q.answers[0]?.alternatives.join(" | ") ?? ""}
          onChange={(e) =>
            p.update("answers", [
              {
                ...p.q.answers[0],
                alternatives: e.target.value
                  .split("|")
                  .map((s) => s.trim())
                  .filter(Boolean),
              },
            ])
          }
        />
      </Field>
      {def.options.map((key) =>
        key === "sourceType" ? (
          <Field key={key} label="Source type">
            <select
              value={p.q.metadata.sourceType ?? "other"}
              onChange={(e) => meta(p, key, e.target.value)}
            >
              <option value="movie">Movie</option>
              <option value="tv">TV Series</option>
              <option value="commercial">TV Commercial</option>
              <option value="other">Other</option>
            </select>
          </Field>
        ) : key === "recordingType" ? (
          <Field key={key} label="Recording type">
            <select
              value={p.q.metadata.recordingType ?? "original"}
              onChange={(e) => meta(p, key, e.target.value)}
            >
              <option value="original">Original</option>
              <option value="impersonation">Impersonation</option>
            </select>
          </Field>
        ) : key === "artist" || key === "fullLyrics" ? (
          <Field
            key={key}
            label={key === "artist" ? "Artist name" : "Full lyrics (host only)"}
          >
            <textarea
              value={p.q.metadata[key] ?? ""}
              onChange={(e) => meta(p, key, e.target.value)}
            />
          </Field>
        ) : (
          <NumericMeta
            {...p}
            key={key}
            name={key}
            label={
              (
                {
                  start: "Audio start time",
                  end: "Audio end time",
                  continuationTime: "Continuation timestamp",
                  answerTimeLimit: "Answer time limit (seconds, 0 = off)",
                  year: "Release year",
                  roundMultiplier: "Round multiplier",
                } as Record<string, string>
              )[key]
            }
          />
        ),
      )}
      <Media {...p} kind="image" role="reveal" label="Answer reveal image" />
    </details>
  );
}
function Flip(p: ResourceFormProps) {
  return (
    <div className="question-form-grid">
      <Section title="On the card">
        <Prompt {...p} />
      </Section>
      <Section title="Host answer">
        <Answer {...p} />
        <p className="question-field-hint">
          Shown to the audience when you reveal the answer.
        </p>
      </Section>
    </div>
  );
}
function Henyo(p: ResourceFormProps) {
  return (
    <div className="question-form-grid">
      <Section title="Secret word">
        <Answer {...p} />
      </Section>
      <Section title="Organize the word">
        <Category {...p} />
        <p className="question-field-hint">
          Suggested categories: Tao, Hayop, Bagay, Lugar, Pagkain.
        </p>
      </Section>
    </div>
  );
}
function Feud(p: ResourceFormProps) {
  const answers = p.q.answers;
  const move = (i: number, direction: number) => {
    const next = [...answers];
    [next[i], next[i + direction]] = [next[i + direction], next[i]];
    p.update(
      "answers",
      next.map((a, n) => ({ ...a, rank: n + 1 })),
    );
  };
  return (
    <div className="question-form-grid question-survey-layout">
      <Section title="Audience prompt">
        <Prompt {...p} />
        <details className="setup-details">
          <summary>Optional details</summary>
          <Category {...p} />
          <NumericMeta {...p} name="roundMultiplier" label="Round multiplier" />
        </details>
      </Section>
      <section className="question-section">
        <div className="section-heading">
          <h3>Survey answers</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={answers.length >= 12}
            onClick={() =>
              p.update("answers", [
                ...answers,
                {
                  text: "",
                  rank: answers.length + 1,
                  points: 10,
                  alternatives: [],
                },
              ])
            }
          >
            <Plus size={15} />
            Add answer
          </Button>
        </div>
        {answers.map((a: any, i: number) => (
          <div className="survey-answer" key={i}>
            <Field label={`Answer ${i + 1}`}>
              <input
                required
                value={a.text}
                onChange={(e) =>
                  p.update(
                    "answers",
                    answers.map((v: any, j: number) =>
                      i === j ? { ...v, text: e.target.value } : v,
                    ),
                  )
                }
              />
            </Field>
            <Field label={`Points ${i + 1}`}>
              <input
                required
                type="number"
                min="0"
                max="10000"
                value={a.points}
                onChange={(e) =>
                  p.update(
                    "answers",
                    answers.map((v: any, j: number) =>
                      i === j ? { ...v, points: +e.target.value } : v,
                    ),
                  )
                }
              />
            </Field>
            <div className="actions">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Move answer ${i + 1} up`}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <ArrowUp size={16} />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Move answer ${i + 1} down`}
                disabled={i === answers.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown size={16} />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Remove answer ${i + 1}`}
                disabled={answers.length <= 2}
                onClick={() =>
                  p.update(
                    "answers",
                    answers
                      .filter((_: any, j: number) => j !== i)
                      .map((v: any, j: number) => ({ ...v, rank: j + 1 })),
                  )
                }
              >
                <Trash2 size={16} />
              </Button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
function Audio(p: ResourceFormProps) {
  return (
    <div className="question-form-grid">
      <Section title="Question recording">
        <Media
          {...p}
          label={
            p.q.gameId === "guess-the-voice"
              ? "Voice recording"
              : p.q.gameId === "name-the-tune"
                ? "Soundtrack audio"
                : "Song audio"
          }
        />
      </Section>
      <Section title="Host answer">
        <Answer {...p} />
        <Options {...p} />
      </Section>
    </div>
  );
}
function Lyrics(p: ResourceFormProps) {
  return (
    <div className="question-form-grid">
      <Section title="Song and playback">
        <Media {...p} label="Song audio" stop />
        <Field label="Song title">
          <input
            required
            value={p.q.metadata.songTitle ?? ""}
            onChange={(e) => meta(p, "songTitle", e.target.value)}
          />
        </Field>
        <NumericMeta
          {...p}
          required
          name="stopTime"
          label="Audio stop timestamp"
        />
      </Section>
      <Section title="Lyrics challenge">
        <Field label="Lyrics before the missing section">
          <textarea
            required
            value={p.q.metadata.lyricsBefore ?? ""}
            onChange={(e) => meta(p, "lyricsBefore", e.target.value)}
          />
        </Field>
        <Answer {...p} />
      </Section>
      <div className="question-options-wide">
        <Options {...p} />
      </div>
    </div>
  );
}
function Movie(p: ResourceFormProps) {
  const mode = p.q.metadata.mode ?? "text";
  return (
    <div className="question-form-grid">
      <Section title="Audience clue">
        <Field label="Clue type">
          <select
            value={mode}
            onChange={(e) => {
              meta(p, "mode", e.target.value);
              p.update(
                "media",
                p.q.media.filter((m: any) => m.role !== "question"),
              );
            }}
          >
            <option value="text">Text clue</option>
            <option value="image">Image</option>
            <option value="video">Video clip</option>
            <option value="audio">Audio clip</option>
          </select>
        </Field>
        {mode === "text" || mode === "emoji" ? (
          <Prompt {...p} />
        ) : (
          <Media {...p} kind={mode} label="Movie clue media" />
        )}
      </Section>
      <Section title="Host answer">
        <Answer {...p} />
        <Field label="Hint">
          <input
            value={p.q.clue}
            onChange={(e) => p.update("clue", e.target.value)}
          />
        </Field>
        <Options {...p} />
      </Section>
    </div>
  );
}
export const resourceForms = {
  "family-feud": Feud,
  "pinoy-henyo": Henyo,
  "name-the-tune": Audio,
  "guess-the-voice": Audio,
  "guess-the-song": Audio,
  "sing-it-guess-it": Lyrics,
  "guess-the-movie": Movie,
  "flip-card-challenge": Flip,
};

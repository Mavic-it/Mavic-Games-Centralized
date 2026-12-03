import { Eye } from "lucide-react";
import { Archive, Copy, Download, Pencil, Plus, Upload } from "lucide-react";
import { useState } from "react";
import { registry, type GameId } from "../../../../packages/shared/src";
import {
  Badge,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  PageTitle,
  SearchBox,
} from "../components/common";
import { Button } from "../components/ui/button";
import { act, download, send, useData } from "../lib";
function JsonImport({
  onImport,
  label = "Import JSON",
}: {
  onImport: (rows: any[]) => Promise<unknown>;
  label?: string;
}) {
  return (
    <label className="button outline">
      <Upload size={16} />
      {label}
      <input
        type="file"
        accept=".json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f)
            await act(
              async () => onImport(JSON.parse(await f.text())),
              "Imported",
            );
          e.target.value = "";
        }}
      />
    </label>
  );
}

export function Questions() {
  const [game, setGame] = useState("");
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [difficulty, setDifficulty] = useState("");
  const { data, error, isLoading } = useData(
    `/questions?archived=${archived}&search=${encodeURIComponent(search)}${game ? "&gameId=" + game : ""}${difficulty ? "&difficulty=" + difficulty : ""}`,
  );
  const [edit, setEdit] = useState<any>(undefined);
  const [preview, setPreview] = useState<any>(null);
  return (
    <>
      <PageTitle
        eyebrow="FUEL FOR YOUR NEXT GAME"
        title="Question bank"
        description="Your questions, answers, clues and big reveal moments. All in one place."
      >
        <JsonImport onImport={(rows) => send("/questions/import", rows)} />
        <Button
          variant="outline"
          onClick={() =>
            download(
              "questions.json",
              JSON.stringify(data?.map(cleanQuestion), null, 2),
            )
          }
        >
          <Download size={16} /> Export
        </Button>
        <Button onClick={() => setEdit(null)}>
          <Plus size={16} /> Create question
        </Button>
      </PageTitle>
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search questions…"
        />
        <select
          aria-label="Game filter"
          value={game}
          onChange={(e) => setGame(e.target.value)}
        >
          <option value="">All games</option>
          {Object.values(registry).map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
        <select
          aria-label="Difficulty"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
        >
          <option value="">All difficulties</option>
          {["easy", "medium", "hard"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />
          Archived
        </label>
        <span className="push muted">{data?.length ?? 0} questions</span>
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Question</th>
                <th>Game</th>
                <th>Category</th>
                <th>Difficulty</th>
                <th>Readiness</th>
                <th>Previous use</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((q: any) => (
                <tr key={q.id}>
                  <td className="question-cell">
                    <strong>{q.text}</strong>
                    <small>
                      {q.answers.map((a: any) => a.text).join(" · ")}
                    </small>
                  </td>
                  <td>{registry[q.gameId as GameId].title}</td>
                  <td>{q.category?.name ?? "General"}</td>
                  <td>
                    <Badge>{q.difficulty}</Badge>
                  </td>
                  <td>
                    <Badge
                      tone={
                        registry[q.gameId as GameId].media &&
                        !q.media.some((m: any) => m.role === "question")
                          ? "amber"
                          : "mint"
                      }
                    >
                      {registry[q.gameId as GameId].media &&
                      !q.media.some((m: any) => m.role === "question")
                        ? "Needs media"
                        : "Ready"}
                    </Badge>
                  </td>
                  <td>
                    <Badge>{q.usageCount ?? 0} sessions</Badge>
                  </td>
                  <td>
                    <div className="actions">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Preview question"
                        onClick={() => setPreview(q)}
                      >
                        <Eye size={16} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit question"
                        onClick={() => setEdit(q)}
                      >
                        <Pencil size={16} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Duplicate question"
                        onClick={() =>
                          act(() =>
                            send("/questions", {
                              ...cleanQuestion(q),
                              text: `${q.text} (copy)`,
                            }),
                          )
                        }
                      >
                        <Copy size={16} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Archive or restore question"
                        onClick={() =>
                          act(() =>
                            send(
                              `/questions/${q.id}`,
                              { archived: !q.archived },
                              "PATCH",
                            ),
                          )
                        }
                      >
                        <Archive size={16} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data?.length && <Empty />}
        </div>
      )}
      {preview && (
        <QuestionPreview question={preview} onClose={() => setPreview(null)} />
      )}
      {edit !== undefined && (
        <QuestionEditor question={edit} onClose={() => setEdit(undefined)} />
      )}
    </>
  );
}

function cleanQuestion(q: any) {
  return {
    gameId: q.gameId,
    text: q.text,
    categoryId: q.categoryId,
    difficulty: q.difficulty,
    clue: q.clue,
    explanation: q.explanation,
    points: q.points,
    timer: q.timer,
    metadata: q.metadata,
    archived: q.archived,
    answers: q.answers.map((a: any) => ({
      text: a.text,
      alternatives: a.alternatives,
      rank: a.rank,
      points: a.points,
    })),
    media: q.media.map((m: any) => ({ mediaId: m.mediaId, role: m.role })),
  };
}

function QuestionEditor({
  question,
  onClose,
}: {
  question: any;
  onClose: () => void;
}) {
  const [q, setQ] = useState<any>(
    question
      ? cleanQuestion(question)
      : {
          gameId: "flip-card-challenge",
          text: "",
          categoryId: null,
          difficulty: "medium",
          clue: "",
          explanation: "",
          points: 10,
          timer: null,
          metadata: {},
          answers: [{ text: "", alternatives: [], rank: 1, points: 10 }],
          media: [],
        },
  );
  const { data: categories } = useData("/categories");
  const { data: media } = useData("/media");
  const update = (key: string, v: any) => setQ({ ...q, [key]: v });
  return (
    <Modal
      title={question ? "Edit question" : "Create question"}
      onClose={onClose}
      wide
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await act(() =>
              send(
                question ? `/questions/${question.id}` : "/questions",
                q,
                question ? "PUT" : "POST",
              ),
            )
          )
            onClose();
        }}
      >
        <div className="form-grid">
          <Field label="Game">
            <select
              value={q.gameId}
              onChange={(e) => update("gameId", e.target.value)}
            >
              {Object.values(registry).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Category">
            <select
              value={q.categoryId ?? ""}
              onChange={(e) => update("categoryId", e.target.value || null)}
            >
              <option value="">General</option>
              {categories?.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          label="Public question / prompt"
          hint="Keep song titles and identities in private answers, never in this public prompt."
        >
          <textarea
            required
            value={q.text}
            onChange={(e) => update("text", e.target.value)}
          />
        </Field>
        <div className="answer-editor">
          <div className="section-heading">
            <h3>Private answers</h3>
            {q.gameId === "family-feud" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  update("answers", [
                    ...q.answers,
                    {
                      text: "",
                      rank: q.answers.length + 1,
                      points: 10,
                      alternatives: [],
                    },
                  ])
                }
              >
                <Plus size={14} /> Add answer
              </Button>
            )}
          </div>
          {q.answers.map((a: any, i: number) => (
            <div className="form-grid answer-row" key={i}>
              <Field label={`Answer ${i + 1}`}>
                <input
                  required
                  value={a.text}
                  onChange={(e) =>
                    update(
                      "answers",
                      q.answers.map((v: any, j: number) =>
                        j === i ? { ...v, text: e.target.value } : v,
                      ),
                    )
                  }
                />
              </Field>
              <Field label="Accepted alternatives (separate with |)">
                <input
                  value={a.alternatives.join("|")}
                  onChange={(e) =>
                    update(
                      "answers",
                      q.answers.map((v: any, j: number) =>
                        j === i
                          ? { ...v, alternatives: e.target.value.split("|") }
                          : v,
                      ),
                    )
                  }
                />
              </Field>
              {q.gameId === "family-feud" && (
                <Field label="Survey points">
                  <input
                    type="number"
                    min="0"
                    value={a.points}
                    onChange={(e) =>
                      update(
                        "answers",
                        q.answers.map((v: any, j: number) =>
                          j === i
                            ? { ...v, points: Number(e.target.value) }
                            : v,
                        ),
                      )
                    }
                  />
                </Field>
              )}
            </div>
          ))}
        </div>
        <div className="form-grid three">
          <Field label="Difficulty">
            <select
              value={q.difficulty}
              onChange={(e) => update("difficulty", e.target.value)}
            >
              {["easy", "medium", "hard"].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </Field>
          <Field label="Points">
            <input
              type="number"
              min="0"
              value={q.points}
              onChange={(e) => update("points", +e.target.value)}
            />
          </Field>
          <Field label="Timer override (seconds)">
            <input
              type="number"
              min="0"
              placeholder="Use game default"
              value={q.timer ?? ""}
              onChange={(e) =>
                update("timer", e.target.value === "" ? null : +e.target.value)
              }
            />
          </Field>
        </div>
        <div className="form-grid">
          <Field label="Clue">
            <input
              value={q.clue}
              onChange={(e) => update("clue", e.target.value)}
            />
          </Field>
          <Field label="Artist / version (private)">
            <input
              value={q.metadata.artist ?? ""}
              onChange={(e) =>
                update("metadata", { ...q.metadata, artist: e.target.value })
              }
            />
          </Field>
        </div>
        <div className="form-grid">
          {["question", "reveal"].map((role) => (
            <Field
              key={role}
              label={`${role === "question" ? "Question media" : "Reveal image / media"}`}
            >
              <select
                value={q.media.find((m: any) => m.role === role)?.mediaId ?? ""}
                onChange={(e) =>
                  update("media", [
                    ...q.media.filter((m: any) => m.role !== role),
                    ...(e.target.value
                      ? [{ mediaId: e.target.value, role }]
                      : []),
                  ])
                }
              >
                <option value="">None</option>
                {media
                  ?.filter((m: any) => !m.archived)
                  .map((m: any) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </Field>
          ))}
        </div>
        <div className="form-grid">
          {[
            "name-the-tune",
            "guess-the-song",
            "sing-it-guess-it",
            "guess-the-voice",
            "guess-the-movie",
          ].includes(q.gameId) && (
            <>
              <Field label="Clip start override (seconds)">
                <input
                  type="number"
                  min="0"
                  step=".1"
                  value={q.metadata.start ?? ""}
                  onChange={(e) =>
                    update("metadata", {
                      ...q.metadata,
                      start:
                        e.target.value === "" ? undefined : +e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Clip end override (seconds)">
                <input
                  type="number"
                  min="0"
                  step=".1"
                  value={q.metadata.end ?? ""}
                  onChange={(e) =>
                    update("metadata", {
                      ...q.metadata,
                      end: e.target.value === "" ? undefined : +e.target.value,
                    })
                  }
                />
              </Field>
            </>
          )}
          {["guess-the-song", "sing-it-guess-it"].includes(q.gameId) && (
            <Field label="Album / recording version">
              <input
                value={q.metadata.album ?? ""}
                onChange={(e) =>
                  update("metadata", { ...q.metadata, album: e.target.value })
                }
              />
            </Field>
          )}
          {["guess-the-song", "guess-the-movie"].includes(q.gameId) && (
            <Field label="Release year (optional)">
              <input
                type="number"
                min="1800"
                max="2200"
                value={q.metadata.year ?? ""}
                onChange={(e) =>
                  update("metadata", {
                    ...q.metadata,
                    year: e.target.value === "" ? undefined : +e.target.value,
                  })
                }
              />
            </Field>
          )}
          {q.gameId === "name-the-tune" && (
            <Field label="Soundtrack name (private)">
              <input
                value={q.metadata.soundtrackName ?? ""}
                onChange={(e) =>
                  update("metadata", {
                    ...q.metadata,
                    soundtrackName: e.target.value,
                  })
                }
              />
            </Field>
          )}
          {q.gameId === "guess-the-voice" && (
            <Field label="Recording type">
              <select
                value={q.metadata.recordingType ?? "original"}
                onChange={(e) =>
                  update("metadata", {
                    ...q.metadata,
                    recordingType: e.target.value,
                  })
                }
              >
                <option value="original">Original recording</option>
                <option value="impersonation">
                  Clearly labeled impersonation
                </option>
              </select>
            </Field>
          )}
          {q.gameId === "guess-the-movie" && (
            <Field label="Question mode">
              <select
                value={q.metadata.mode ?? "text"}
                onChange={(e) =>
                  update("metadata", { ...q.metadata, mode: e.target.value })
                }
              >
                {["text", "emoji", "image", "video", "audio"].map((mode) => (
                  <option key={mode}>{mode}</option>
                ))}
              </select>
            </Field>
          )}
          {q.gameId === "sing-it-guess-it" && (
            <Field label="Singing instructions (public)">
              <input
                value={q.metadata.instructions ?? ""}
                onChange={(e) =>
                  update("metadata", {
                    ...q.metadata,
                    instructions: e.target.value,
                  })
                }
              />
            </Field>
          )}
        </div>
        <Field label="Explanation / notes">
          <textarea
            value={q.explanation}
            onChange={(e) => update("explanation", e.target.value)}
          />
        </Field>
        <div className="modal-footer">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button>Save question</Button>
        </div>
      </form>
    </Modal>
  );
}

function QuestionPreview({
  question: q,
  onClose,
}: {
  question: any;
  onClose: () => void;
}) {
  return (
    <Modal title="Question preview - host only" onClose={onClose} wide>
      <Badge tone="purple">Private answers below</Badge>
      <h2 style={{ marginTop: 20 }}>{q.text}</h2>
      {q.answers.map((a: any) => (
        <div className="list-row" key={a.id}>
          <strong>
            {a.rank}. {a.text}
          </strong>
          <span>
            {a.points} points
            {a.alternatives.length
              ? " / Also accept: " + a.alternatives.join(", ")
              : ""}
          </span>
        </div>
      ))}
      {q.clue && <p>Clue: {q.clue}</p>}
      {q.explanation && <p>{q.explanation}</p>}
      {q.media.map((m: any) => (
        <div key={m.mediaId} className="question-media-preview">
          <p>
            {m.role === "reveal" ? "Answer reveal" : "Question media"}:{" "}
            {m.media.name}
          </p>
          {m.media.mime.startsWith("image") ? (
            <img
              className="media-preview"
              src={`/api/media/${m.mediaId}/file`}
              alt="Question resource"
            />
          ) : m.media.mime.startsWith("audio") ? (
            <audio
              controls
              preload="metadata"
              src={`/api/media/${m.mediaId}/file`}
            />
          ) : (
            <video
              controls
              preload="metadata"
              className="media-preview"
              src={`/api/media/${m.mediaId}/file`}
            />
          )}
        </div>
      ))}
    </Modal>
  );
}

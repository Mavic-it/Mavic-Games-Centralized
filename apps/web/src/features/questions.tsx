import { Archive, Download, Eye, Pencil, Plus, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { QuestionEditor, cleanQuestion } from "./question-editor";
import { Categories } from "./categories";
import { registry, type GameId } from "../../../../packages/shared/src";
import { resourceTitle } from "../../../../packages/shared/src/game-resources";
import {
  Badge,
  Empty,
  ErrorBox,
  Loading,
  Modal,
  PageTitle,
  SearchBox,
} from "../components/common";
import { Button } from "../components/ui/button";
import { ConfirmationDialog } from "../components/confirmation-dialog";
import { Pagination } from "../components/pagination";
import { act, api, download, send, useData } from "../lib";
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
  const [params, setParams] = useSearchParams();
  const [game, setGame] = useState(params.get("game") ?? "");
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [difficulty, setDifficulty] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10);
  const [exporting, setExporting] = useState(false),
    [pending, setPending] = useState<any>(null);
  const filters = new URLSearchParams({
    archived: String(archived),
    search,
    ...(game ? { gameId: game } : {}),
    ...(difficulty ? { difficulty } : {}),
    ...(category ? { categoryId: category } : {}),
  });
  const { data: categories } = useData("/categories");
  const { data, error, isLoading } = useData(
    `/questions?${filters}&page=${page}&limit=${pageSize}`,
  );
  useEffect(() => {
    if (data) {
      const last = Math.max(1, Math.ceil(data.total / pageSize));
      if (page > last) setPage(last);
    }
  }, [data, page, pageSize]);
  const [edit, setEdit] = useState<any>(undefined);
  const [preview, setPreview] = useState<any>(null);
  return (
    <>
      <PageTitle level={2} title="Questions">
        <JsonImport onImport={(rows) => send("/questions/import", rows)} />
        <Button
          variant="outline"
          disabled={exporting || !data?.total}
          onClick={async () => {
            setExporting(true);
            await act(async () => {
              const rows: any[] = [];
              let exportPage = 1,
                total = 0;
              do {
                const batch = await api(
                  `/questions?${filters}&page=${exportPage++}&limit=1000`,
                );
                rows.push(...batch.items);
                total = batch.total;
                if (!batch.items.length) break;
              } while (rows.length < total);
              download(
                "questions.json",
                JSON.stringify(rows.map(cleanQuestion), null, 2),
              );
            }, "Questions exported");
            setExporting(false);
          }}
        >
          <Download size={16} /> {exporting ? "Exporting…" : "Export"}
        </Button>
        <Button onClick={() => setEdit(null)}>
          <Plus size={16} /> Create question
        </Button>
      </PageTitle>
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search questions…"
        />
        <select
          aria-label="Game filter"
          value={game}
          onChange={(e) => {
            setGame(e.target.value);
            setPage(1);
          }}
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
          onChange={(e) => {
            setDifficulty(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All difficulties</option>
          {["easy", "medium", "hard"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Question category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All categories</option>
          {categories?.map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Button
          variant="ghost"
          onClick={() =>
            setParams((current) => {
              const next = new URLSearchParams(current);
              next.set("categories", "1");
              return next;
            })
          }
        >
          Manage categories
        </Button>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => {
              setArchived(e.target.checked);
              setPage(1);
            }}
          />
          Archived
        </label>
        <span className="push muted">{data?.total ?? 0} questions</span>
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="panel paged-table-panel">
          <div className="table-wrap">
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
                {data?.items.map((q: any) => (
                  <tr key={q.id}>
                    <td className="question-cell">
                      <strong>{resourceTitle(q)}</strong>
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
                          aria-label="Archive or restore question"
                          onClick={() => setPending(q)}
                        >
                          <Archive size={16} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data?.items.length && (
              <Empty
                title="No matching questions"
                text="Try another filter or create a question."
              />
            )}
          </div>
          <Pagination
            page={page}
            pageSize={pageSize}
            total={data?.total ?? 0}
            onPage={setPage}
            onPageSize={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            label="Questions"
          />
        </div>
      )}
      {preview && (
        <QuestionPreview question={preview} onClose={() => setPreview(null)} />
      )}
      {params.has("categories") && (
        <Modal
          title="Manage categories"
          className="categories-modal"
          onClose={() =>
            setParams((current) => {
              const next = new URLSearchParams(current);
              next.delete("categories");
              return next;
            })
          }
        >
          <Categories />
        </Modal>
      )}
      {edit !== undefined && (
        <QuestionEditor
          question={edit}
          initialGame={
            Object.hasOwn(registry, game) ? (game as GameId) : undefined
          }
          onClose={() => setEdit(undefined)}
        />
      )}
      {pending && (
        <ConfirmationDialog
          title={pending.archived ? "Restore question?" : "Archive question?"}
          description={
            pending.archived
              ? "This question will return to the active library."
              : "Archive this question? Saved games, question packs and scores will be kept."
          }
          confirmLabel={
            pending.archived ? "Restore question" : "Archive question"
          }
          onClose={() => setPending(null)}
          onConfirm={() =>
            act(
              () =>
                send(
                  `/questions/${pending.id}`,
                  { archived: !pending.archived },
                  "PATCH",
                ),
              pending.archived ? "Question restored" : "Question archived",
            )
          }
        />
      )}
    </>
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
    <Modal
      title="Question preview - host only"
      onClose={onClose}
      wide
      className="question-preview-modal"
    >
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

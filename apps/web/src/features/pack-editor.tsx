import { GripVertical, Library, ListOrdered, X } from "lucide-react";
import { Reorder, useDragControls, useReducedMotion } from "motion/react";
import { useEffect, useId, useState } from "react";
import { registry, type GameId } from "../../../../packages/shared/src";
import { resourceTitle } from "../../../../packages/shared/src/game-resources";
import {
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  ModalActions,
  SearchBox,
} from "../components/common";
import { Pagination } from "../components/pagination";
import { Button } from "../components/ui/button";
import { act, send, useData } from "../lib";

export function PackEditor({
  pack,
  onClose,
}: {
  pack: any;
  onClose: () => void;
}) {
  const formId = useId();
  const [name, setName] = useState(pack?.name ?? ""),
    [description, setDescription] = useState(pack?.description ?? "");
  const [ids, setIds] = useState<string[]>(
    pack?.items.map((i: any) => i.questionId) ?? [],
  );
  const [known, setKnown] = useState<Record<string, any>>(() =>
    Object.fromEntries(
      (pack?.items ?? []).map((i: any) => [i.questionId, i.question]),
    ),
  );
  const [search, setSearch] = useState(""),
    [game, setGame] = useState(""),
    [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false),
    [mobilePanel, setMobilePanel] = useState("library"),
    [announcement, setAnnouncement] = useState("");
  const { data, error, isLoading } = useData(
    `/questions?${new URLSearchParams({ page: String(page), limit: "10", search, ...(game ? { gameId: game } : {}) })}`,
  );
  useEffect(() => {
    if (data && page > Math.max(1, Math.ceil(data.total / 10)))
      setPage(Math.max(1, Math.ceil(data.total / 10)));
  }, [data, page]);
  const title = (id: string) =>
    known[id] ? resourceTitle(known[id]) : "Saved question";
  const move = (id: string, to: number) => {
    if (to < 0 || to >= ids.length) return;
    const next = [...ids];
    next.splice(next.indexOf(id), 1);
    next.splice(to, 0, id);
    setIds(next);
    setAnnouncement(
      `${title(id)} moved to position ${to + 1} of ${ids.length}.`,
    );
  };
  return (
    <Modal
      title="Build a question pack"
      onClose={onClose}
      wide
      className="pack-editor-modal"
      footer={
        <div className="pack-editor-footer">
          <span>{ids.length} selected questions</span>
          <ModalActions
            onCancel={onClose}
            form={formId}
            submitLabel="Save pack"
            busy={busy}
          />
        </div>
      }
    >
      <form
        id={formId}
        className="pack-editor-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          if (
            await act(
              () =>
                send(
                  pack ? `/question-packs/${pack.id}` : "/question-packs",
                  { name, description, questionIds: ids },
                  pack ? "PUT" : "POST",
                ),
              "Question pack saved",
            )
          )
            onClose();
          setBusy(false);
        }}
      >
        <div className="pack-basics">
          <Field label="Pack name">
            <input
              required
              maxLength={100}
              placeholder="Name this collection"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Description">
            <input
              maxLength={1000}
              placeholder="What is this pack for?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
        </div>
        <div className="pack-mobile-tabs" aria-label="Pack sections">
          <Button
            type="button"
            variant={mobilePanel === "library" ? "default" : "ghost"}
            aria-pressed={mobilePanel === "library"}
            onClick={() => setMobilePanel("library")}
          >
            Question library
          </Button>
          <Button
            type="button"
            variant={mobilePanel === "order" ? "default" : "ghost"}
            aria-pressed={mobilePanel === "order"}
            onClick={() => setMobilePanel("order")}
          >
            Question order ({ids.length})
          </Button>
        </div>
        <div className="pack-editor-grid">
          <section
            className={`pack-library resource-editor-panel ${mobilePanel === "library" ? "mobile-active" : ""}`}
            aria-label="Question library"
          >
            <div className="section-heading">
              <h3>
                <Library size={18} /> Question library
              </h3>
              <span className="event-count">{data?.total ?? 0} questions</span>
            </div>
            <div className="pack-library-filters">
              <SearchBox
                value={search}
                onChange={(v) => {
                  setSearch(v);
                  setPage(1);
                }}
                placeholder="Search pack questions"
              />
              <select
                aria-label="Pack game filter"
                value={game}
                onChange={(e) => {
                  setGame(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All games</option>
                {Object.values(registry).map((g) => (
                  <option value={g.id} key={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="pack-question-list">
              {isLoading ? (
                <Loading />
              ) : error ? (
                <ErrorBox error={error} />
              ) : !data?.items.length ? (
                <Empty
                  title="No matching questions"
                  text="Try another search or game."
                />
              ) : (
                data.items.map((q: any) => (
                  <label
                    key={q.id}
                    className={ids.includes(q.id) ? "selected" : ""}
                  >
                    <input
                      type="checkbox"
                      aria-label={resourceTitle(q)}
                      checked={ids.includes(q.id)}
                      onChange={(e) => {
                        setKnown((current) => ({ ...current, [q.id]: q }));
                        setIds((current) =>
                          e.target.checked
                            ? [...current, q.id]
                            : current.filter((id) => id !== q.id),
                        );
                      }}
                    />
                    <span>
                      <strong>{resourceTitle(q)}</strong>
                      <small>{registry[q.gameId as GameId].title}</small>
                    </span>
                  </label>
                ))
              )}
            </div>
            <Pagination
              page={page}
              pageSize={10}
              total={data?.total ?? 0}
              onPage={setPage}
              label="Pack question library"
              busy={isLoading}
            />
          </section>
          <section
            className={`pack-order resource-editor-panel ${mobilePanel === "order" ? "mobile-active" : ""}`}
            aria-label="Question order"
          >
            <div className="section-heading">
              <h3>
                <ListOrdered size={18} /> Question order
              </h3>
              <span className="event-count">{ids.length}</span>
            </div>
            <p className="question-field-hint">
              Drag a handle to reorder. Arrow keys work when it is focused.
            </p>
            <Reorder.Group
              as="ol"
              axis="y"
              values={ids}
              onReorder={setIds}
              layoutScroll
              className="pack-order-list"
              aria-label="Pack play order"
            >
              {ids.map((id, index) => (
                <PackOrderItem
                  key={id}
                  id={id}
                  index={index}
                  title={title(id)}
                  archived={known[id]?.archived}
                  onMove={(to) => move(id, to)}
                  onRemove={() => setIds(ids.filter((v) => v !== id))}
                />
              ))}
            </Reorder.Group>
            {!ids.length && (
              <Empty
                title="Build your lineup"
                text="Select questions from the library. They are added in the order you choose."
              />
            )}
            <p className="sr-only" role="status">
              {announcement}
            </p>
          </section>
        </div>
      </form>
    </Modal>
  );
}
function PackOrderItem({
  id,
  title,
  index,
  archived,
  onMove,
  onRemove,
}: {
  id: string;
  title: string;
  index: number;
  archived?: boolean;
  onMove: (index: number) => void;
  onRemove: () => void;
}) {
  const controls = useDragControls(),
    reducedMotion = useReducedMotion();
  const [dragging, setDragging] = useState(false);
  return (
    <Reorder.Item
      as="li"
      value={id}
      dragControls={controls}
      dragListener={false}
      className={`pack-order-item ${dragging ? "is-dragging" : ""}`}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      transition={reducedMotion ? { duration: 0 } : { duration: 0.18 }}
    >
      <button
        type="button"
        className="event-drag-handle"
        aria-label={`Reorder ${title}`}
        title="Drag or use Up and Down arrow keys"
        onPointerDown={(e) => controls.start(e)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            onMove(index + (e.key === "ArrowUp" ? -1 : 1));
          }
        }}
      >
        <GripVertical size={18} />
      </button>
      <span className="event-order-number">
        {String(index + 1).padStart(2, "0")}
      </span>
      <div>
        <strong>{title}</strong>
        {archived && <small>Archived · kept in this pack</small>}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove ${title}`}
        onClick={onRemove}
      >
        <X size={15} />
      </Button>
    </Reorder.Item>
  );
}

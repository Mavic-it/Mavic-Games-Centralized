import { Gamepad2, GripVertical, Settings2, UsersRound, X } from "lucide-react";
import { Reorder, useDragControls, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import {
  gameIds,
  registry,
  type GameId,
} from "../../../../packages/shared/src";
import { CheckList } from "../components/check-list";
import { Field, Modal } from "../components/common";
import { ImageSelect } from "../components/image-select";
import { Button } from "../components/ui/button";
import { act, send } from "../lib";

export function EventEditor({
  event,
  players,
  onClose,
}: {
  event: any;
  players: any[];
  onClose: () => void;
}) {
  const formId = useId();
  const [name, setName] = useState(event?.name ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [eventDate, setDate] = useState(() => {
    const value = new Date(event?.date ?? Date.now());
    return new Date(value.getTime() - value.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [venue, setVenue] = useState(event?.venue ?? "");
  const [logoId, setLogoId] = useState(event?.logoId ?? null);
  const [theme, setTheme] = useState(event?.theme ?? "classic");
  const [status, setStatus] = useState(event?.status ?? "planned");
  const [ids, setIds] = useState<string[]>(
    event?.players
      .filter((p: any) => !p.excluded)
      .map((p: any) => p.playerId) ?? players.map((p) => p.id),
  );
  const [eventPoints, setEventPoints] = useState<Record<string, number>>(
    Object.fromEntries(
      (event?.lineup ?? []).map((g: any) => [g.gameId, g.eventPoints]),
    ),
  );
  const [lineup, setLineup] = useState<GameId[]>(
    event?.lineup.map((l: any) => l.gameId) ?? [...gameIds],
  );
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(false);
  const [mobilePanel, setMobilePanel] = useState("participants");
  const [announcement, setAnnouncement] = useState("");
  const selectedCount = players.filter((p) => ids.includes(p.id)).length;
  const retained = (event?.players ?? []).filter(
    (ep: any) => !players.some((p) => p.id === ep.playerId),
  );
  const moveGame = (gameId: GameId, destination: number) => {
    const next = [...lineup],
      from = next.indexOf(gameId);
    if (destination < 0 || destination >= next.length || from === destination)
      return;
    next.splice(from, 1);
    next.splice(destination, 0, gameId);
    setLineup(next);
    setAnnouncement(
      `${registry[gameId].title} moved to position ${destination + 1} of ${next.length}.`,
    );
  };
  return (
    <>
      <Modal
        title={event ? "Edit event" : "Create event"}
        onClose={() => {
          if (!busy) onClose();
        }}
        wide
        className="event-editor-modal"
        footer={
          <div className="event-editor-footer">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDetails(true)}
              disabled={busy}
            >
              <Settings2 size={16} /> Event details
            </Button>
            <div className="actions">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" form={formId} disabled={busy}>
                {busy ? "Saving…" : "Save event"}
              </Button>
            </div>
          </div>
        }
      >
        <form
          id={formId}
          className="event-editor-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            const saved = await act(
              () =>
                send(
                  event ? `/events/${event.id}` : "/events",
                  {
                    name,
                    description,
                    date: new Date(eventDate).toISOString(),
                    venue,
                    logoId,
                    theme,
                    status,
                    players: [
                      ...retained.map((ep: any) => ({
                        playerId: ep.playerId,
                        excluded: ep.excluded,
                      })),
                      ...players.map((p) => ({
                        playerId: p.id,
                        excluded: !ids.includes(p.id),
                      })),
                    ],
                    lineup: lineup.map((gameId) => ({
                      gameId,
                      eventPoints: eventPoints[gameId] ?? 10,
                    })),
                  },
                  event ? "PUT" : "POST",
                ),
              "Event saved",
            );
            setBusy(false);
            if (saved) onClose();
          }}
        >
          <div className="event-basics">
            <Field label="Event name">
              <input
                required
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name your event"
              />
            </Field>
            <Field label="Date and time">
              <input
                required
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Status">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="planned">Planned</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
            </Field>
          </div>
          <div
            className="event-mobile-tabs"
            role="tablist"
            aria-label="Event setup"
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                return;
              e.preventDefault();
              const next =
                e.key === "Home"
                  ? "participants"
                  : e.key === "End"
                    ? "lineup"
                    : mobilePanel === "participants"
                      ? "lineup"
                      : "participants";
              setMobilePanel(next);
              e.currentTarget
                .querySelector<HTMLButtonElement>(`[data-panel="${next}"]`)
                ?.focus();
            }}
          >
            <button
              type="button"
              role="tab"
              data-panel="participants"
              tabIndex={mobilePanel === "participants" ? 0 : -1}
              id={`${formId}-participants-tab`}
              aria-selected={mobilePanel === "participants"}
              aria-controls={`${formId}-participants`}
              onClick={() => setMobilePanel("participants")}
            >
              Participants <span>{selectedCount}</span>
            </button>
            <button
              type="button"
              role="tab"
              data-panel="lineup"
              tabIndex={mobilePanel === "lineup" ? 0 : -1}
              id={`${formId}-lineup-tab`}
              aria-selected={mobilePanel === "lineup"}
              aria-controls={`${formId}-lineup`}
              onClick={() => setMobilePanel("lineup")}
            >
              Game lineup <span>{lineup.length}</span>
            </button>
          </div>
          <div className="event-planning-grid">
            <section
              className={`event-editor-panel event-participants ${mobilePanel === "participants" ? "mobile-active" : ""}`}
              id={`${formId}-participants`}
              aria-labelledby={`${formId}-participants-title`}
            >
              <div className="event-panel-heading">
                <h3 id={`${formId}-participants-title`}>
                  <UsersRound size={17} /> Participants
                </h3>
                <span className="event-count">
                  {selectedCount} / {players.length}
                </span>
              </div>
              <div className="event-participant-tools">
                <p>Choose who can join games and draws.</p>
                <div className="actions">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setIds([
                        ...new Set([...ids, ...players.map((p) => p.id)]),
                      ])
                    }
                  >
                    Select all
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setIds(
                        ids.filter((id) => !players.some((p) => p.id === id)),
                      )
                    }
                  >
                    Clear
                  </Button>
                </div>
              </div>
              <CheckList
                items={players}
                value={ids}
                onChange={setIds}
                searchable
              />
              {!!retained.length && (
                <p className="event-retained-note">
                  {retained.length} archived or other saved participants stay
                  linked.
                </p>
              )}
            </section>
            <section
              className={`event-editor-panel event-games ${mobilePanel === "lineup" ? "mobile-active" : ""}`}
              id={`${formId}-lineup`}
              aria-labelledby={`${formId}-lineup-title`}
            >
              <div className="event-panel-heading">
                <h3 id={`${formId}-lineup-title`}>
                  <Gamepad2 size={18} /> Game lineup
                </h3>
                <span className="event-count">{lineup.length} games</span>
              </div>
              <div className="event-lineup-tools">
                <p>Drag the handle to set the play order.</p>
                <select
                  aria-label="Add a game"
                  value=""
                  disabled={lineup.length === gameIds.length}
                  onChange={(e) => {
                    if (e.target.value)
                      setLineup([...lineup, e.target.value as GameId]);
                  }}
                >
                  <option value="">
                    {lineup.length === gameIds.length
                      ? "All games added"
                      : "+ Add game"}
                  </option>
                  {gameIds
                    .filter((g) => !lineup.includes(g))
                    .map((g) => (
                      <option key={g} value={g}>
                        {registry[g].title}
                      </option>
                    ))}
                </select>
              </div>
              <div className="event-lineup-columns" aria-hidden="true">
                <span>Play order</span>
                <span>Event points</span>
              </div>
              <Reorder.Group
                as="ol"
                axis="y"
                values={lineup}
                onReorder={setLineup}
                layoutScroll
                className="event-lineup-list"
                aria-label="Game order"
              >
                {lineup.map((g, i) => (
                  <LineupGame
                    key={g}
                    gameId={g}
                    index={i}
                    points={eventPoints[g] ?? 10}
                    onPoints={(points) =>
                      setEventPoints((current) => ({ ...current, [g]: points }))
                    }
                    onMove={(position) => moveGame(g, position)}
                    onRemove={() => setLineup(lineup.filter((v) => v !== g))}
                  />
                ))}
              </Reorder.Group>
              {!lineup.length && (
                <div className="event-lineup-empty">
                  <Gamepad2 size={28} />
                  <h3>No games added</h3>
                  <p>Choose a game above to build your lineup.</p>
                </div>
              )}
              <p className="sr-only" role="status" aria-live="polite">
                {announcement}
              </p>
            </section>
          </div>
        </form>
      </Modal>
      {details && (
        <Modal
          title="Event details"
          onClose={() => setDetails(false)}
          className="event-details-modal"
          footer={
            <div className="event-editor-footer">
              <p>Included when you save the event.</p>
              <Button type="button" onClick={() => setDetails(false)}>
                Done
              </Button>
            </div>
          }
        >
          <Field label="Venue">
            <input
              maxLength={200}
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Where is the event?"
            />
          </Field>
          <Field label="Description">
            <textarea
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A few details for your event"
            />
          </Field>
          <div className="form-grid">
            <Field label="Theme">
              <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                <option value="classic">Classic</option>
                <option value="christmas">Christmas</option>
              </select>
            </Field>
            <ImageSelect
              label="Event logo"
              value={logoId}
              onChange={setLogoId}
            />
          </div>
        </Modal>
      )}
    </>
  );
}

function LineupGame({
  gameId,
  index,
  points,
  onPoints,
  onMove,
  onRemove,
}: {
  gameId: GameId;
  index: number;
  points: number;
  onPoints: (points: number) => void;
  onMove: (position: number) => void;
  onRemove: () => void;
}) {
  const controls = useDragControls(),
    reducedMotion = useReducedMotion();
  const [dragging, setDragging] = useState(false);
  const game = registry[gameId];
  return (
    <Reorder.Item
      as="li"
      value={gameId}
      dragListener={false}
      dragControls={controls}
      className={`event-lineup-item ${dragging ? "is-dragging" : ""}`}
      data-game-id={gameId}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      transition={reducedMotion ? { duration: 0 } : { duration: 0.18 }}
    >
      <button
        type="button"
        className="event-drag-handle"
        aria-label={`Reorder ${game.title}`}
        title="Drag to reorder, or use the Up and Down arrow keys"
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
      <span className="event-order-number" style={{ color: game.color }}>
        {String(index + 1).padStart(2, "0")}
      </span>
      <strong>{game.title}</strong>
      <input
        type="number"
        required
        min="0"
        max="10000"
        step="1"
        aria-label={`${game.title} event points`}
        value={points}
        onChange={(e) => onPoints(+e.target.value)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove ${game.title}`}
        onClick={onRemove}
      >
        <X size={15} />
      </Button>
    </Reorder.Item>
  );
}

import { ImageSelect } from "../components/image-select";
import { Pencil, Play, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  gameIds,
  registry,
  type GameId,
} from "../../../../packages/shared/src";
import { CheckList } from "../components/check-list";
import { Badge, ErrorBox, Field, Modal, PageTitle } from "../components/common";
import { Button } from "../components/ui/button";
import { act, date, send, useData } from "../lib";
export function Events() {
  const { data: events, error } = useData("/events");
  const { data: players } = useData("/players?limit=1000");
  const [edit, setEdit] = useState<any>(undefined);
  return (
    <>
      <PageTitle
        eyebrow="MAKE IT A MOMENT"
        title="Events"
        description="Bring your people, games and results together under one roof."
      >
        <Button onClick={() => setEdit(null)}>
          <Plus size={16} /> Create event
        </Button>
      </PageTitle>
      {error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="events-grid">
          {events?.map((e: any) => (
            <article className="panel event-card" key={e.id}>
              <div className={`event-cover ${e.theme}`}>
                {e.logoId && (
                  <img
                    className="event-logo"
                    src={`/api/media/${e.logoId}/file`}
                    alt="Event logo"
                  />
                )}
                <span>✦</span>
                <span>
                  {e.theme === "christmas"
                    ? "A season to come together."
                    : "Good times are on the agenda."}
                </span>
                <span>✧</span>
              </div>
              <div className="section-heading">
                <Badge tone="mint">{e.status}</Badge>
                <Button variant="ghost" size="sm" onClick={() => setEdit(e)}>
                  <Pencil size={14} /> Edit event
                </Button>
              </div>
              <h2>{e.name}</h2>
              <p>{e.description}</p>
              <p>
                {date(e.date)} · {e.venue || "Venue to be confirmed"}
              </p>
              <div className="game-details">
                <span>
                  {e.players.filter((p: any) => !p.excluded).length} included
                </span>
                <span>
                  {e.players.filter((p: any) => p.excluded).length} excluded
                </span>
                <span>{e.lineup.length} games</span>
              </div>
              <div className="event-lineup">
                {e.lineup.map((l: any, i: number) => (
                  <div key={l.id}>
                    <span className="lineup-number">{i + 1}</span>
                    <strong>{l.game.title}</strong>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/games/${l.gameId}/configure?event=${e.id}`}>
                        <Play size={13} /> Launch
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
      {edit !== undefined && (
        <EventEditor
          event={edit}
          players={players?.items ?? []}
          onClose={() => setEdit(undefined)}
        />
      )}
    </>
  );
}

function EventEditor({
  event,
  players,
  onClose,
}: {
  event: any;
  players: any[];
  onClose: () => void;
}) {
  const [name, setName] = useState(event?.name ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [eventDate, setDate] = useState(
    new Date(
      new Date(event?.date ?? Date.now()).getTime() -
        new Date().getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 16),
  );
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
  const [lineup, setLineup] = useState<string[]>(
    event?.lineup.map((l: any) => l.gameId) ?? [...gameIds],
  );
  return (
    <Modal
      title={event ? "Edit event" : "Plan a great event"}
      onClose={onClose}
      wide
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await act(() =>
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
                  players: players.map((p) => ({
                    playerId: p.id,
                    excluded: !ids.includes(p.id),
                  })),
                  lineup: lineup.map((gameId) => ({
                    gameId,
                    eventPoints: eventPoints[gameId] ?? 10,
                  })),
                },
                event ? "PUT" : "POST",
              ),
            )
          )
            onClose();
        }}
      >
        <Field label="Event name">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <ImageSelect
          label="Company / event logo (optional)"
          value={logoId}
          onChange={setLogoId}
        />
        <Field label="Description">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <div className="form-grid">
          <Field label="Date and time">
            <input
              required
              type="datetime-local"
              value={eventDate}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Venue">
            <input value={venue} onChange={(e) => setVenue(e.target.value)} />
          </Field>
          <Field label="Theme">
            <select value={theme} onChange={(e) => setTheme(e.target.value)}>
              <option value="classic">Classic</option>
              <option value="christmas">Christmas</option>
            </select>
          </Field>
          <Field label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {["planned", "active", "completed"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>
        <h3>Include participants</h3>
        <p className="muted">
          Unchecked participants are excluded from this event, including random
          selection.
        </p>
        <CheckList items={players} value={ids} onChange={setIds} />
        <h3>Game lineup</h3>
        <CheckList
          items={Object.values(registry)}
          value={lineup}
          onChange={setLineup}
          labelKey="title"
        />
        {lineup.map((g, i) => (
          <div className="list-row" key={g}>
            <span>
              {i + 1}. {registry[g as GameId].title}
            </span>
            <label className="inline-check">
              Event points
              <input
                type="number"
                min="0"
                max="10000"
                style={{ width: 80 }}
                value={eventPoints[g] ?? 10}
                onChange={(e) =>
                  setEventPoints({ ...eventPoints, [g]: +e.target.value })
                }
              />
            </label>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!i}
              onClick={() => {
                const next = [...lineup];
                [next[i - 1], next[i]] = [next[i], next[i - 1]];
                setLineup(next);
              }}
            >
              Move up
            </Button>
          </div>
        ))}
        <div className="modal-footer">
          <Button>Save event</Button>
        </div>
      </form>
    </Modal>
  );
}

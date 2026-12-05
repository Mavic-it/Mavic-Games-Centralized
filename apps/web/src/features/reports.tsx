import { leaderboard } from "../../../../packages/shared/src/reports";
import {
  ArrowUpRight,
  CalendarCheck2,
  Download,
  Eye,
  Gamepad2,
  History,
  SlidersHorizontal,
  Trophy,
  UsersRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SectionTabs } from "../components/section-tabs";
import { registry, type GameId } from "../../../../packages/shared/src";
import {
  Empty,
  ErrorBox,
  Field,
  Loading,
  PageTitle,
} from "../components/common";
import { Button } from "../components/ui/button";
import { Pagination, useTablePage } from "../components/pagination";
import { csv, date, download, useData } from "../lib";
import {
  ResultSummary,
  SessionResults,
  SessionStatus,
  sortedStandings,
  winners,
} from "./session-results";

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("");
const rate = (wins: number, games: number) =>
  games ? Math.round((wins / games) * 100) : 0;

export function Reports() {
  const [params] = useSearchParams();
  const mode =
    params.get("tab") === "leaderboard"
      ? "leaderboard"
      : params.get("tab") === "participation"
        ? "participation"
        : "history";
  const { data: all, error, isLoading } = useData("/sessions");
  const { data: events } = useData("/events");
  const [game, setGame] = useState(""),
    [eventId, setEventId] = useState("");
  const [participant, setParticipant] = useState(""),
    [status, setStatus] = useState("");
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const [eventScoring, setEventScoring] = useState(false),
    [details, setDetails] = useState<any>(null);
  const query = participant.toLowerCase().trim();
  const dateError = !!from && !!to && from > to;
  const hasFilters = !!(game || eventId || query || status || from || to);
  const reset = () => {
    setGame("");
    setEventId("");
    setParticipant("");
    setStatus("");
    setFrom("");
    setTo("");
  };
  const matchesTarget = (t: any) =>
    t.name.toLowerCase().includes(query) ||
    t.members.some((m: any) => m.name.toLowerCase().includes(query));
  const filtered = (all ?? []).filter(
    (s: any) =>
      !dateError &&
      (!game || s.gameId === game) &&
      (!eventId || s.eventId === eventId) &&
      (!status || s.status === status) &&
      (!from ||
        new Date(s.createdAt).getTime() >=
          new Date(`${from}T00:00:00`).getTime()) &&
      (!to ||
        new Date(s.createdAt).getTime() <=
          new Date(`${to}T23:59:59.999`).getTime()) &&
      (!query ||
        s.state.targets.some(matchesTarget) ||
        s.players.some((p: any) =>
          p.displayName.toLowerCase().includes(query),
        )),
  );
  const completed = filtered.filter((s: any) => s.status === "completed");
  const participation = new Map<string, any>();
  const included = new Set<string>();
  for (const session of filtered)
    for (const p of session.players) {
      if (!p.excluded) included.add(p.playerId);
      const row = participation.get(p.playerId) ?? {
        playerId: p.playerId,
        displayName: p.displayName,
        games: 0,
        wins: 0,
        excluded: 0,
      };
      if (p.excluded) row.excluded++;
      else if (session.status === "completed") {
        row.games++;
        const target = session.state.targets.find(
          (t: any) =>
            t.id === p.playerId ||
            t.members.some((m: any) => m.id === p.playerId),
        );
        if (
          target &&
          target.score ===
            Math.max(...session.state.targets.map((t: any) => t.score))
        )
          row.wins++;
      }
      participation.set(p.playerId, row);
    }
  const matchingNames = new Set(
    filtered.flatMap((s: any) =>
      s.state.targets.filter(matchesTarget).map((t: any) => t.name),
    ),
  );
  const leaders = leaderboard(completed)
    .filter((r) => !query || matchingNames.has(r.name))
    .sort(
      (a, b) =>
        (eventScoring ? b.eventPoints - a.eventPoints : b.score - a.score) ||
        a.name.localeCompare(b.name),
    );
  const people = [...participation.values()]
    .filter((p) => !query || p.displayName.toLowerCase().includes(query))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
  const rows =
    mode === "history" ? filtered : mode === "leaderboard" ? leaders : people;
  const paging = useTablePage<any>(
    rows,
    JSON.stringify([
      mode,
      game,
      eventId,
      query,
      status,
      from,
      to,
      eventScoring,
    ]),
  );
  const heading =
    mode === "history"
      ? "Recent sessions"
      : mode === "leaderboard"
        ? "Overall standings"
        : "Player participation";
  return (
    <div className="results-workspace">
      <PageTitle
        title="Results"
        description="Review sessions, standings and participation."
      >
        <Button
          variant="outline"
          disabled={!rows.length || isLoading || !!error}
          onClick={() =>
            download(
              `${mode}.csv`,
              csv(
                rows.map((r: any) =>
                  mode === "history"
                    ? {
                        game: r.game.title,
                        event: r.event?.name ?? "Quick play",
                        date: r.createdAt,
                        status: r.status,
                        scores: r.state.targets
                          .map((t: any) => `${t.name}: ${t.score}`)
                          .join(" / "),
                        winners: winners(r)
                          .map((t) => t.name)
                          .join(" / "),
                      }
                    : r,
                ),
              ),
              "text/csv",
            )
          }
        >
          <Download size={16} /> Export CSV
        </Button>
      </PageTitle>
      <SectionTabs
        label="Result sections"
        defaultTab="history"
        items={[
          { id: "history", label: "Game History" },
          { id: "leaderboard", label: "Leaderboard" },
          { id: "participation", label: "Player Statistics" },
        ]}
      />
      <section className="results-overview" aria-label="Results overview">
        {[
          {
            label: "Sessions",
            value: filtered.length,
            icon: History,
            tone: "purple",
          },
          {
            label: "Completed",
            value: completed.length,
            icon: CalendarCheck2,
            tone: "mint",
          },
          {
            label: "In progress",
            value: filtered.length - completed.length,
            icon: Gamepad2,
            tone: "amber",
          },
          {
            label: "Participants",
            value: included.size,
            icon: UsersRound,
            tone: "blue",
          },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className={`result-stat ${tone}`}>
            <span>
              <Icon size={18} />
            </span>
            <div>
              <strong>{isLoading ? "—" : value}</strong>
              <p>{label}</p>
            </div>
          </div>
        ))}
      </section>
      <section className="panel results-filters" aria-label="Result filters">
        <div className="results-filter-heading">
          <h2>
            <SlidersHorizontal size={16} /> Filters
          </h2>
          {hasFilters && (
            <Button size="sm" variant="ghost" onClick={reset}>
              <X size={14} /> Clear filters
            </Button>
          )}
        </div>
        <div className="results-filter-grid">
          <Field label="Game">
            <select
              aria-label="Filter history by game"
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
          </Field>
          <Field label="Event">
            <select
              aria-label="Filter by event"
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
            >
              <option value="">All events</option>
              {events?.map((e: any) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Player or team">
            <input
              aria-label="Player or team filter"
              placeholder="Search names…"
              value={participant}
              onChange={(e) => setParticipant(e.target.value)}
            />
          </Field>
          <Field label="Status">
            <select
              aria-label="Result status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="completed">Completed</option>
              <option value="playing">In progress</option>
              <option value="paused">Paused</option>
              <option value="ready">Ready</option>
            </select>
          </Field>
          <Field label="From date">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field label="To date">
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
        </div>
        {dateError && (
          <p role="alert" className="error-text">
            Choose an end date on or after the start date.
          </p>
        )}
      </section>
      <div className="results-section-heading">
        <div>
          <h2>
            {heading}
            <span>{rows.length}</span>
          </h2>
          <p>
            {mode === "history"
              ? "Leading scores at a glance. Open details for full standings."
              : mode === "leaderboard"
                ? "Completed sessions only. Shared wins count for each winner."
                : "Completed games, wins and exclusions for each player."}
          </p>
        </div>
        {mode === "leaderboard" && (
          <label className="inline-check result-scoring-toggle">
            <input
              type="checkbox"
              checked={eventScoring}
              onChange={(e) => setEventScoring(e.target.checked)}
            />
            Use normalized event points
          </label>
        )}
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="panel paged-table-panel results-table-panel">
          <div className="table-wrap">
            <table
              className={
                mode === "history"
                  ? "results-history-table"
                  : "results-ranking-table"
              }
              aria-label={
                mode === "history"
                  ? "Game history"
                  : mode === "leaderboard"
                    ? "Leaderboard standings"
                    : "Player statistics"
              }
            >
              <thead>
                <tr>
                  {(mode === "history"
                    ? [
                        "Session",
                        "Event",
                        "Date",
                        "Leading scores",
                        "Status",
                        "Result",
                        "Actions",
                      ]
                    : mode === "leaderboard"
                      ? [
                          "Rank",
                          "Player / team",
                          eventScoring ? "Event points" : "Total points",
                          "Games",
                          "Wins",
                          "Win rate",
                        ]
                      : [
                          "Player",
                          "Games completed",
                          "Wins",
                          "Win rate",
                          "Times excluded",
                        ]
                  ).map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paging.items.map((r: any, i: number) => (
                  <tr key={r.id ?? r.playerId ?? `${r.name}-${i}`}>
                    {mode === "history" ? (
                      <>
                        <td>
                          <div className="result-session-name">
                            <span
                              className="result-game-icon"
                              style={{
                                color: registry[r.gameId as GameId].color,
                              }}
                            >
                              <Gamepad2 size={18} />
                            </span>
                            <div>
                              <strong>{r.game.title}</strong>
                              <small>
                                {r.state.targets.length}{" "}
                                {r.state.targets.some(
                                  (t: any) => t.members.length > 1,
                                )
                                  ? "teams / players"
                                  : "players"}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span
                            className="result-event-name"
                            title={r.event?.name ?? "Quick play"}
                          >
                            {r.event?.name ?? "Quick play"}
                          </span>
                        </td>
                        <td>
                          <span className="result-date">
                            {date(r.createdAt)}
                            <small>
                              {new Date(r.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </small>
                          </span>
                        </td>
                        <td>
                          <div className="result-score-preview">
                            {sortedStandings(r)
                              .slice(0, 2)
                              .map((t) => (
                                <div key={t.id}>
                                  <span title={t.name}>{t.name}:</span>{" "}
                                  <strong>{t.score}</strong>
                                </div>
                              ))}
                            {r.state.targets.length > 2 && (
                              <small>
                                +{r.state.targets.length - 2} more in details
                              </small>
                            )}
                          </div>
                        </td>
                        <td>
                          <SessionStatus status={r.status} />
                        </td>
                        <td>
                          <ResultSummary session={r} />
                        </td>
                        <td>
                          <div className="result-row-actions">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setDetails(r)}
                              aria-label={`View results for ${r.game.title}`}
                            >
                              <Eye size={14} /> Details
                            </Button>
                            <Link className="text-link" to={`/play/${r.id}`}>
                              View session <ArrowUpRight size={12} />
                            </Link>
                          </div>
                        </td>
                      </>
                    ) : mode === "leaderboard" ? (
                      <>
                        <td>
                          <span
                            className={`rank result-rank ${(paging.page - 1) * paging.pageSize + i < 3 ? "result-rank-top" : ""}`}
                          >
                            {(paging.page - 1) * paging.pageSize + i + 1}
                          </span>
                        </td>
                        <td>
                          <div className="person result-person">
                            <span className="avatar">{initials(r.name)}</span>
                            <strong>{r.name}</strong>
                          </div>
                        </td>
                        <td>
                          <strong className="result-points">
                            {eventScoring ? r.eventPoints : r.score}
                          </strong>
                        </td>
                        <td>{r.games}</td>
                        <td>
                          <span className="result-win-count">
                            <Trophy size={14} />
                            {r.wins}
                          </span>
                        </td>
                        <td>
                          <WinRate wins={r.wins} games={r.games} />
                        </td>
                      </>
                    ) : (
                      <>
                        <td>
                          <div className="person result-person">
                            <span className="avatar">
                              {initials(r.displayName)}
                            </span>
                            <strong>{r.displayName}</strong>
                          </div>
                        </td>
                        <td>{r.games}</td>
                        <td>
                          <span className="result-win-count">
                            <Trophy size={14} />
                            {r.wins}
                          </span>
                        </td>
                        <td>
                          <WinRate wins={r.wins} games={r.games} />
                        </td>
                        <td>{r.excluded}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && (
              <div className="results-empty">
                <Empty
                  title={
                    hasFilters
                      ? "No matching results"
                      : mode === "history"
                        ? "No sessions yet"
                        : "No completed results yet"
                  }
                  text={
                    hasFilters
                      ? "Try a different game, event, name or date range."
                      : "Play a game to see its results here."
                  }
                />
                {hasFilters && (
                  <Button variant="outline" onClick={reset}>
                    Reset filters
                  </Button>
                )}
              </div>
            )}
          </div>
          <Pagination
            {...paging}
            label={
              mode === "history"
                ? "Game history"
                : mode === "leaderboard"
                  ? "Leaderboard"
                  : "Player statistics"
            }
          />
        </div>
      )}
      {details && (
        <SessionResults session={details} onClose={() => setDetails(null)} />
      )}
    </div>
  );
}
function WinRate({ wins, games }: { wins: number; games: number }) {
  const percent = rate(wins, games);
  return (
    <div className="result-win-rate">
      <span>{percent}%</span>
      <div
        role="meter"
        aria-label="Win rate"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

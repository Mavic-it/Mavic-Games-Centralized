import { CalendarDays, Gamepad2, Trophy, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { registry, type GameId } from "../../../../packages/shared/src";
import {
  Badge,
  Empty,
  ErrorBox,
  Loading,
  Modal,
  SearchBox,
} from "../components/common";
import { Pagination } from "../components/pagination";
import { date, useData } from "../lib";
export function PlayerHistory({
  player,
  onClose,
}: {
  player: any;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("all");
  const { data, error, isLoading } = useData(
    `/players/${player.id}/history?${new URLSearchParams({ page: String(page), limit: "5", search, status })}`,
  );
  const summary = data?.summary;
  return (
    <Modal
      title="Player history"
      onClose={onClose}
      wide
      className="player-history-modal"
      footer={
        data && (
          <Pagination
            page={data.page}
            pageSize={data.limit}
            total={data.total}
            onPage={setPage}
            label="Player history"
            busy={isLoading}
          />
        )
      }
    >
      <div className="history-profile">
        <span className="avatar avatar-large">
          {player.firstName[0]}
          {player.lastName[0]}
        </span>
        <div>
          <h3>{player.displayName}</h3>
          <p>
            {[player.department?.name, player.branch?.name]
              .filter(Boolean)
              .join(" · ") || "Game participation"}
          </p>
        </div>
      </div>
      {summary && (
        <div className="history-stats">
          <div>
            <Gamepad2 size={18} />
            <strong>{summary.sessions}</strong>
            <span>Sessions</span>
          </div>
          <div>
            <CalendarDays size={18} />
            <strong>{summary.completed}</strong>
            <span>Completed</span>
          </div>
          <div>
            <Trophy size={18} />
            <strong>{summary.wins}</strong>
            <span>Wins</span>
          </div>
        </div>
      )}
      <div className="toolbar history-filters">
        <SearchBox
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search games or events"
        />
        <select
          aria-label="History status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All sessions</option>
          <option value="completed">Completed</option>
          <option value="active">In progress</option>
          <option value="excluded">Excluded</option>
        </select>
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : data?.items.length ? (
        <div className="history-timeline">
          {data.items.map((r: any) => (
            <Link
              key={r.sessionId}
              className="history-entry"
              to={`/play/${r.sessionId}`}
            >
              <span
                className="history-game-icon"
                style={{ color: registry[r.gameId as GameId]?.color }}
              >
                <Gamepad2 size={23} />
              </span>
              <div className="history-entry-content">
                <div className="history-entry-title">
                  <h3>{r.gameName}</h3>
                  <Badge
                    tone={r.excluded ? "amber" : r.winner ? "mint" : "purple"}
                  >
                    {r.excluded ? "Excluded" : r.winner ? "Winner" : r.status}
                  </Badge>
                </div>
                <p>{r.eventName ?? "Quick play"}</p>
                <div className="history-entry-meta">
                  <span>
                    <CalendarDays size={14} />
                    {date(r.date)}
                  </span>
                  {r.teamName && (
                    <span>
                      <Users size={14} />
                      {r.teamName}
                    </span>
                  )}
                  {r.score != null && (
                    <strong>
                      {r.score} {r.teamName ? "team points" : "points"}
                    </strong>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty
          title={
            search || status !== "all" ? "No matching games" : "No games yet"
          }
          text={
            search || status !== "all"
              ? "Try a different search or status."
              : "This player's games and scores will appear here."
          }
        />
      )}
    </Modal>
  );
}

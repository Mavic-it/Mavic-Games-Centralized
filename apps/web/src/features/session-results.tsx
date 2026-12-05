import { CalendarDays, Gamepad2, Trophy, UsersRound } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { registry, type GameId } from "../../../../packages/shared/src";
import { Badge, Empty, Modal, SearchBox } from "../components/common";
import { Pagination, useTablePage } from "../components/pagination";
import { Button } from "../components/ui/button";
import { date } from "../lib";

export const sortedStandings = (session: any): any[] =>
  [...session.state.targets].sort((a, b) => b.score - a.score);
export function winners(session: any): any[] {
  const standings = sortedStandings(session);
  return session.status === "completed"
    ? standings.filter((t) => t.score === standings[0]?.score)
    : [];
}
export function SessionStatus({ status }: { status: string }) {
  return (
    <Badge
      tone={
        status === "completed"
          ? "mint"
          : status === "paused"
            ? "amber"
            : "purple"
      }
    >
      {status === "playing"
        ? "In progress"
        : status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
}
export function ResultSummary({ session }: { session: any }) {
  const list = winners(session);
  if (!list.length)
    return (
      <span className="result-pending">
        {session.status === "completed" ? "No standings" : "Awaiting result"}
      </span>
    );
  return (
    <div className="result-winner">
      <Trophy size={15} />
      <div>
        <strong title={list.map((t) => t.name).join(", ")}>
          {list.length === 1 ? list[0].name : "Shared win"}
        </strong>
        {list.length > 1 && <small>{list.length} joint winners</small>}
      </div>
    </div>
  );
}
export function SessionResults({
  session,
  onClose,
}: {
  session: any;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const standings = sortedStandings(session);
  const rows = standings
    .map((t, i) => ({
      ...t,
      place: standings.findIndex((v) => v.score === t.score) + 1,
      winner: session.status === "completed" && t.score === standings[0]?.score,
      key: `${t.id}-${i}`,
    }))
    .filter((t) =>
      `${t.name} ${t.members.map((m: any) => m.name).join(" ")}`
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
    );
  const paging = useTablePage(rows, search);
  const game = registry[session.gameId as GameId];
  const winnerCount = winners(session).length;
  return (
    <Modal
      title="Session results"
      wide
      className="session-results-modal"
      onClose={onClose}
      footer={
        <>
          <Pagination {...paging} label="Session standings" />
          <div className="session-results-footer">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button asChild>
              <Link to={`/play/${session.id}`}>
                {session.status === "completed"
                  ? "View session"
                  : "Resume session"}
              </Link>
            </Button>
          </div>
        </>
      }
    >
      <div className="session-result-heading">
        <span className="result-game-icon" style={{ color: game.color }}>
          <Gamepad2 size={24} />
        </span>
        <div>
          <h3>{session.game.title}</h3>
          <p>{session.event?.name ?? "Quick play"}</p>
        </div>
        <SessionStatus status={session.status} />
      </div>
      <div className="session-result-meta">
        <span>
          <CalendarDays size={14} />
          {date(session.createdAt)} ·{" "}
          {new Date(session.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
        <span>
          <UsersRound size={14} />
          {standings.length}{" "}
          {standings.some((t) => t.members.length > 1)
            ? "teams / players"
            : "players"}
        </span>
      </div>
      <div className="session-result-outcome">
        <ResultSummary session={session} />
        {session.status !== "completed" && (
          <p>
            Scores reflect this saved session. Resume it to continue playing.
          </p>
        )}
      </div>
      <div className="section-heading session-standings-heading">
        <h3>Full standings</h3>
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search standings"
        />
      </div>
      <div className="panel paged-table-panel">
        <div className="table-wrap">
          <table className="session-standings-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Player / team</th>
                <th>Score</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {paging.items.map((t) => (
                <tr key={t.key}>
                  <td>
                    <span className={`rank ${t.winner ? "rank-winner" : ""}`}>
                      {t.place}
                    </span>
                  </td>
                  <td>
                    <strong>{t.name}</strong>
                    {t.members.length > 1 && (
                      <details className="standings-members">
                        <summary>{t.members.length} team members</summary>
                        <p>{t.members.map((m: any) => m.name).join(" · ")}</p>
                      </details>
                    )}
                  </td>
                  <td>
                    <strong className="result-points">{t.score}</strong>
                  </td>
                  <td>
                    {t.winner ? (
                      <Badge tone="mint">
                        {winnerCount > 1 ? "Joint winner" : "Winner"}
                      </Badge>
                    ) : session.status === "completed" ? (
                      <span className="muted">Completed</span>
                    ) : (
                      <span className="muted">In progress</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <Empty
              title="No matching standings"
              text="Try another player or team name."
            />
          )}
        </div>
      </div>
    </Modal>
  );
}

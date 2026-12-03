import { leaderboard } from "../../../../packages/shared/src/reports";
import { Download } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { registry } from "../../../../packages/shared/src";
import {
  Badge,
  Empty,
  ErrorBox,
  Loading,
  PageTitle,
} from "../components/common";
import { Button } from "../components/ui/button";
import { csv, date, download, useData } from "../lib";
export function Reports({
  mode,
}: {
  mode: "history" | "leaderboard" | "participation";
}) {
  const { error, isLoading } = useData("/reports");
  const { data: all } = useData("/sessions");
  const [game, setGame] = useState("");
  const { data: events } = useData("/events");
  const [eventId, setEventId] = useState("");
  const [participant, setParticipant] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [eventScoring, setEventScoring] = useState(false);
  const filtered = (all ?? []).filter(
    (s: any) =>
      (!game || s.gameId === game) &&
      (!eventId || s.eventId === eventId) &&
      (!from || s.createdAt.slice(0, 10) >= from) &&
      (!to || s.createdAt.slice(0, 10) <= to) &&
      (!participant ||
        s.state.targets.some(
          (t: any) =>
            t.name.toLowerCase().includes(participant.toLowerCase()) ||
            t.members.some((m: any) =>
              m.name.toLowerCase().includes(participant.toLowerCase()),
            ),
        )),
  );
  const participation = new Map<string, any>();
  for (const session of filtered)
    for (const p of session.players) {
      const key = p.playerId + "-" + p.excluded;
      const row = participation.get(key) ?? {
        playerId: p.playerId,
        displayName: p.displayName,
        excluded: p.excluded,
        _count: 0,
      };
      row._count++;
      participation.set(key, row);
    }

  const rows =
    mode === "history"
      ? filtered
      : mode === "leaderboard"
        ? leaderboard(
            filtered.filter((s: any) => s.status === "completed"),
          ).sort((a, b) =>
            eventScoring ? b.eventPoints - a.eventPoints : b.score - a.score,
          )
        : [...participation.values()];
  return (
    <>
      <PageTitle
        title={
          mode === "history"
            ? "Game history"
            : mode === "leaderboard"
              ? "Leaderboard"
              : "Player participation"
        }
        description="Real games, real results. Your event memories, saved locally."
      >
        <Button
          variant="outline"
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
                        winners: r.state.targets
                          .filter(
                            (t: any) =>
                              t.score ===
                              Math.max(
                                ...r.state.targets.map((t: any) => t.score),
                              ),
                          )
                          .map((t: any) => t.name)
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
      {
        <div className="toolbar">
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
          <input
            aria-label="Player or team filter"
            placeholder="Player or team name"
            value={participant}
            onChange={(e) => setParticipant(e.target.value)}
          />
          <input
            aria-label="From date"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          <input
            aria-label="To date"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
          {mode === "leaderboard" && (
            <label className="inline-check">
              <input
                type="checkbox"
                checked={eventScoring}
                onChange={(e) => setEventScoring(e.target.checked)}
              />
              Use normalized event points
            </label>
          )}
        </div>
      }
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                {(mode === "history"
                  ? ["Game", "Event", "Date", "Players", "Status", "Winner", ""]
                  : mode === "leaderboard"
                    ? ["Rank", "Player / team", "Total points", "Games", "Wins"]
                    : ["Player", "Participation", "Sessions"]
                ).map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r: any, i: number) => (
                <tr key={r.id ?? `${r.playerId}-${i}`}>
                  {mode === "history" ? (
                    <>
                      <td>{r.game.title}</td>
                      <td>{r.event?.name ?? "Quick play"}</td>
                      <td>{date(r.createdAt)}</td>
                      <td>
                        {r.players.filter((p: any) => !p.excluded).length}
                      </td>
                      <td>
                        <Badge
                          tone={r.status === "completed" ? "mint" : "purple"}
                        >
                          {r.status}
                        </Badge>
                      </td>
                      <td>
                        {r.status === "completed"
                          ? r.state.targets
                              .filter(
                                (t: any) =>
                                  t.score ===
                                  Math.max(
                                    ...r.state.targets.map((t: any) => t.score),
                                  ),
                              )
                              .map((t: any) => t.name)
                              .join(" / ")
                          : "—"}
                      </td>
                      <td>
                        <Link className="text-link" to={`/play/${r.id}`}>
                          View session
                        </Link>
                      </td>
                    </>
                  ) : mode === "leaderboard" ? (
                    <>
                      <td>
                        <span className="rank">{i + 1}</span>
                      </td>
                      <td>
                        <strong>{r.name}</strong>
                      </td>
                      <td>{eventScoring ? r.eventPoints : r.score}</td>
                      <td>{r.games}</td>
                      <td>{r.wins}</td>
                    </>
                  ) : (
                    <>
                      <td>{r.displayName}</td>
                      <td>
                        <Badge tone={r.excluded ? "amber" : "mint"}>
                          {r.excluded ? "Declined" : "Included"}
                        </Badge>
                      </td>
                      <td>{r._count}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <Empty
              title="The story starts with a game"
              text="Play a session and your results will appear here."
            />
          )}
        </div>
      )}
    </>
  );
}

import type { SessionState } from "./index";
export function leaderboard(
  sessions: { state: unknown; eventId?: string | null }[],
) {
  const totals = new Map<
    string,
    {
      name: string;
      score: number;
      games: number;
      wins: number;
      eventPoints: number;
    }
  >();
  for (const session of sessions) {
    const state = session.state as SessionState;
    const max = Math.max(...state.targets.map((t) => t.score));
    for (const target of state.targets) {
      const key = target.members.length
        ? target.members
            .map((m) => m.id)
            .sort()
            .join("|")
        : target.id;
      const row = totals.get(key) ?? {
        name: target.name,
        score: 0,
        games: 0,
        wins: 0,
        eventPoints: 0,
      };
      row.score += target.score;
      row.games++;
      if (target.score === max) {
        row.wins++;
        if (session.eventId) row.eventPoints += state.config.eventPoints ?? 10;
      }
      totals.set(key, row);
    }
  }
  return [...totals.values()].sort((a, b) => b.score - a.score);
}

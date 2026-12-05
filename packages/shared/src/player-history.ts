import type { SessionState } from "./index";
type Record = {
  sessionId: string;
  excluded: boolean;
  teamId?: string | null;
  session: {
    purpose?: string;
    createdAt: Date | string;
    status: string;
    game: { id: string; title: string };
    event?: { name: string } | null;
    state: unknown;
  };
};
export function playerHistory(records: Record[], playerId: string) {
  const items = records
    .filter((r) => r.session.purpose !== "picker")
    .map((r) => {
      const state = r.session.state as SessionState;
      const target = state.targets.find(
        (t) => t.id === playerId || t.members.some((m) => m.id === playerId),
      );
      const completed = r.session.status === "completed" && !r.excluded;
      return {
        sessionId: r.sessionId,
        gameId: r.session.game.id,
        gameName: r.session.game.title,
        eventName: r.session.event?.name ?? null,
        date: r.session.createdAt,
        status: r.session.status,
        excluded: r.excluded,
        teamName:
          r.teamId || (target?.members.length ?? 0) > 1
            ? (target?.name ?? null)
            : null,
        score: r.excluded ? null : (target?.score ?? null),
        winner:
          completed &&
          !!target &&
          target.score === Math.max(...state.targets.map((t) => t.score)),
      };
    });
  return {
    items,
    summary: {
      sessions: items.length,
      completed: items.filter((i) => i.status === "completed" && !i.excluded)
        .length,
      wins: items.filter((i) => i.winner).length,
      excluded: items.filter((i) => i.excluded).length,
    },
  };
}

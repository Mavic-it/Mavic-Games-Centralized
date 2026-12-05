import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Gamepad2,
  Play,
  CalendarDays,
  List,
  Brain,
  Headphones,
  Mic,
  Music2,
  Radio,
  Film,
  Layers,
} from "lucide-react";
import { registry, type GameId } from "../../../packages/shared/src";
import { useData, date } from "./lib";
import {
  Empty,
  ErrorBox,
  Loading,
  PageTitle,
  SearchBox,
} from "./components/common";
import { Button } from "./components/ui/button";
export const icons = {
  list: List,
  brain: Brain,
  headphones: Headphones,
  mic: Mic,
  music: Music2,
  radio: Radio,
  film: Film,
  layers: Layers,
};
export function GameArt({ gameId }: { gameId: GameId }) {
  const g = registry[gameId];
  const Icon = icons[g.icon as keyof typeof icons];
  return (
    <div
      className={`game-art art-${gameId}`}
      style={{ "--game-color": g.color } as React.CSSProperties}
      aria-hidden="true"
    >
      <Icon size={40} strokeWidth={1.6} />
    </div>
  );
}
export function GameCard({ game }: { game: { id: GameId } }) {
  const g = registry[game.id];
  return (
    <article className="game-card">
      <GameArt gameId={g.id} />
      <div className="game-card-body">
        <h3>{g.title}</h3>
        <p>{g.description}</p>
        <Button asChild>
          <Link to={`/games/${g.id}/setup`} aria-label={`Play ${g.title}`}>
            <Play size={16} /> Play
          </Link>
        </Button>
      </div>
    </article>
  );
}
export function Dashboard() {
  const { data: d, error, isLoading } = useData("/dashboard");
  const {
    data: games,
    error: gamesError,
    isLoading: gamesLoading,
  } = useData("/games");
  if (isLoading || gamesLoading) return <Loading />;
  if (error || gamesError) return <ErrorBox error={error || gamesError} />;
  const upcoming = d.upcomingEvent;
  const active = d.activeSession;
  return (
    <>
      <PageTitle title="Ready to play?">
        <Button asChild>
          <Link to="/games">
            <Play size={18} /> Start a Game
          </Link>
        </Button>
      </PageTitle>
      <div className="quick-stats" aria-label="Quick statistics">
        <span>
          <Users size={19} />
          <strong>{d.players}</strong> Total players
        </span>
        <span>
          <Gamepad2 size={19} />
          <strong>{d.games}</strong> Available games
        </span>
        {!!d.upcomingCount && (
          <span>
            <CalendarDays size={19} />
            <strong>{d.upcomingCount}</strong> Upcoming events
          </span>
        )}
      </div>
      {(active || upcoming) && (
        <div className="home-notices">
          {active && (
            <section className="panel continue-game">
              <div>
                <h2>Continue game</h2>
                <p>
                  {active.game.title} · {active.event?.name ?? "Quick play"}
                </p>
              </div>
              <Button asChild variant="outline">
                <Link to={`/play/${active.id}`}>Continue</Link>
              </Button>
            </section>
          )}
          {upcoming && (
            <section className="panel">
              <h2>Upcoming event</h2>
              <Link className="list-row" to="/events">
                <span>
                  <strong>{upcoming.name}</strong>
                  <small>{date(upcoming.date)}</small>
                </span>
                <span>{upcoming._count.players} participants</span>
              </Link>
            </section>
          )}
        </div>
      )}
      <section aria-label="Available games">
        <div className="section-heading">
          <h2>Available games</h2>
        </div>
        <div className="game-grid">
          {games?.map((g: { id: GameId }) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
        {!games?.length && <Empty title="No games available" />}
      </section>
    </>
  );
}
export function GameLibrary() {
  const { data: games, error, isLoading } = useData("/games");
  const [search, setSearch] = useState("");
  const filtered = games?.filter((g: { title: string }) =>
    g.title.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        title="Games"
        description="Choose a game, select players, and play."
      />
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search games"
        />
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : !filtered?.length ? (
        <Empty title="No matching games" text="Try another game name." />
      ) : (
        <div className="game-grid">
          {filtered.map((g: { id: GameId }) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
      )}
    </>
  );
}

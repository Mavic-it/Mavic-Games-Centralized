import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Gamepad2,
  BookOpen,
  Images,
  Plus,
  Play,
  CalendarDays,
  Clock3,
  List,
  Brain,
  Headphones,
  Mic,
  Music2,
  Radio,
  Film,
  Layers,
  ChevronRight,
  MonitorUp,
  Check,
  HardDrive,
  Trophy,
  Sparkles,
} from "lucide-react";
import { motion } from "motion/react";
import { registry, type GameId } from "../../../packages/shared/src";
import { useData, bytes, date } from "./lib";
import {
  Badge,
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
export function GameArt({
  gameId,
  small = false,
}: {
  gameId: GameId;
  small?: boolean;
}) {
  const g = registry[gameId];
  const Icon = icons[g.icon as keyof typeof icons];
  return (
    <div
      className={`game-art art-${gameId} ${small ? "art-small" : ""}`}
      style={{ "--game-color": g.color } as React.CSSProperties}
    >
      <div className="art-grid" />
      <div className="art-orbit orbit-one" />
      <div className="art-orbit orbit-two" />
      {gameId === "family-feud" ? (
        <div className="feud-art">
          <small>THE SURVEY SAYS</small>
          <strong>
            FAMILY
            <br />
            <em>FEUD</em>
          </strong>
          <div>✦ &nbsp; ✦ &nbsp; ✦</div>
        </div>
      ) : gameId === "flip-card-challenge" ? (
        <div className="cards-art">
          {[1, 2, 3].map((n) => (
            <span key={n}>{n === 2 ? "?" : "✦"}</span>
          ))}
        </div>
      ) : (
        <div className="icon-art">
          <Icon strokeWidth={1.3} />
          <span>{g.short}</span>
        </div>
      )}
      <span className="art-spark spark-one">✦</span>
      <span className="art-spark spark-two">+</span>
    </div>
  );
}
export function GameCard({ game, index = 0 }: { game: any; index?: number }) {
  const g = registry[game.id as GameId];
  return (
    <motion.article
      className="game-card"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.035 }}
    >
      <Link to={`/games/${g.id}/configure`} tabIndex={-1}>
        <GameArt gameId={g.id} />
      </Link>
      <div className="game-card-body">
        <div className="card-meta">
          <Badge>{g.category}</Badge>
          <span>{game.questionCount} questions</span>
        </div>
        <h3>{g.title}</h3>
        <p>{g.description}</p>
        <div className="game-details">
          <span>
            <Users size={14} />{" "}
            {g.id === "family-feud" ? "2 teams" : "Individual / teams"}
          </span>
          <span>
            <Clock3 size={14} /> {game.settings.timer}s
          </span>
        </div>
        <div className="game-card-actions">
          <Button asChild variant="outline" size="sm">
            <Link to={`/games/${g.id}/configure`}>Configure</Link>
          </Button>
          <Button asChild size="sm">
            <Link to={`/games/${g.id}/configure`}>
              <Play size={13} fill="currentColor" /> Play game
            </Link>
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
export function Dashboard() {
  const { data: d, error, isLoading } = useData("/dashboard");
  const { data: games } = useData("/games");
  if (isLoading) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  return (
    <>
      <PageTitle
        eyebrow="LET’S MAKE IT A GOOD ONE"
        title="Good times start here."
        description="Your games, your people, your next unforgettable event."
      >
        <Button asChild variant="outline">
          <Link to="/display/standby" target="gamehub-projection">
            <MonitorUp size={16} /> Projection screen
          </Link>
        </Button>
        <Button asChild>
          <Link to="/events">
            <Plus size={16} /> Create event
          </Link>
        </Button>
      </PageTitle>
      <section className="welcome-banner">
        <div className="banner-copy">
          <Badge tone="purple">
            <Sparkles size={12} /> A LITTLE COMPETITION. A LOT OF CONNECTION.
          </Badge>
          <h2>
            Bring the room together.
            <br />
            <span>Let the games begin.</span>
          </h2>
          <p>
            Eight ways to break the ice, spark a little rivalry,
            <br />
            and make memories worth keeping.
          </p>
          <Button asChild>
            <Link to="/games">
              <Gamepad2 size={17} /> Explore game library
            </Link>
          </Button>
          <span className="banner-note">
            <Check size={13} /> Ready when you are. Even offline.
          </span>
        </div>
        <div className="banner-illustration" aria-hidden="true">
          <div className="halo" />
          <span className="floating-star star-a">✦</span>
          <span className="floating-star star-b">✧</span>
          <div className="ticket ticket-back">
            <Trophy size={52} />
            <span>GOOD TIMES</span>
          </div>
          <div className="ticket ticket-front">
            <Gamepad2 size={93} strokeWidth={1.2} />
            <span>LET’S PLAY</span>
            <div className="ticket-dots">● ● ●</div>
          </div>
          <div className="mini-ticket">
            <Music2 size={25} />
          </div>
          <span className="floating-star star-c">+</span>
        </div>
      </section>
      <div className="stats-grid">
        {[
          [
            Users,
            "Registered players",
            d.players,
            "Your people, always ready",
            "mint",
          ],
          [
            Gamepad2,
            "Games to play",
            d.games,
            "Something for everyone",
            "purple",
          ],
          [
            BookOpen,
            "Questions in the bank",
            d.questions,
            "Big ideas for your next round",
            "amber",
          ],
          [
            Images,
            "Local media files",
            d.media,
            `${bytes(d.storageBytes)} stored on this computer`,
            "pink",
          ],
        ].map(([Icon, label, value, note, color]: any) => (
          <div className="stat-card" key={label}>
            <div className={`stat-icon ${color}`}>
              <Icon size={20} />
            </div>
            <div>
              <span className="stat-label">{label}</span>
              <strong>{value}</strong>
              <small>{note}</small>
            </div>
          </div>
        ))}
      </div>
      <section>
        <div className="section-heading">
          <div>
            <h2>
              Find your next crowd favorite{" "}
              <span className="subtle-count">{d.games} games</span>
            </h2>
            <p>A familiar classic or a brand new challenge?</p>
          </div>
          <Link className="text-link" to="/games">
            View all games <ChevronRight size={15} />
          </Link>
        </div>
        <div className="game-grid dashboard-games">
          {games?.slice(0, 4).map((g: any, i: number) => (
            <GameCard key={g.id} game={g} index={i} />
          ))}
        </div>
      </section>
      <div className="dashboard-bottom">
        <section className="panel">
          <div className="section-heading">
            <h2>Coming together</h2>
            <Link className="text-link" to="/events">
              All events <ChevronRight size={14} />
            </Link>
          </div>
          {d.events.length ? (
            d.events.slice(0, 2).map((e: any) => (
              <Link to="/events" className="event-preview" key={e.id}>
                <span className="event-date">
                  <strong>{new Date(e.date).getDate()}</strong>
                  <small>
                    {new Date(e.date)
                      .toLocaleString("en", { month: "short" })
                      .toUpperCase()}
                  </small>
                </span>
                <div>
                  <h3>{e.name}</h3>
                  <p>
                    {e.venue || "Venue to be confirmed"} · {e._count.players}{" "}
                    participants
                  </p>
                </div>
                <Badge tone="mint">{e.status}</Badge>
              </Link>
            ))
          ) : (
            <Empty
              title="Make room for a great event"
              text="Create an event to bring your game lineup together."
            />
          )}
        </section>
        <section className="panel">
          <div className="section-heading">
            <h2>Your event toolkit</h2>
            <span className="muted">A head start</span>
          </div>
          <div className="toolkit">
            {[
              [
                Users,
                "Add your people",
                "Register once. Play together anytime.",
                "/players",
              ],
              [
                BookOpen,
                "Build a question pack",
                "Make the game a little more you.",
                "/questions",
              ],
              [
                Images,
                "Upload local media",
                "Your songs, clips and reveal moments.",
                "/media",
              ],
            ].map(([Icon, title, text, url]: any) => (
              <Link key={url} to={url}>
                <span className="tool-icon">
                  <Icon size={19} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </div>
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
        </section>
      </div>
      <section className="panel recent-panel">
        <div className="section-heading">
          <h2>Recently in play</h2>
          <Link to="/history" className="text-link">
            Game history <ChevronRight size={14} />
          </Link>
        </div>
        {!d.recent.length ? (
          <div className="recent-empty">
            <span className="empty-icon">
              <Play size={20} />
            </span>
            <div>
              <strong>Your first great game is waiting.</strong>
              <p>Completed games and winners will appear here.</p>
            </div>
            <Button variant="outline" asChild>
              <Link to="/games">Pick a game</Link>
            </Button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Game</th>
                  <th>Event</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {d.recent.slice(0, 5).map((s: any) => (
                  <tr key={s.id}>
                    <td>{s.game.title}</td>
                    <td>{s.event?.name ?? "Quick play"}</td>
                    <td>{date(s.createdAt)}</td>
                    <td>
                      <Badge>{s.status}</Badge>
                    </td>
                    <td>
                      <Link className="text-link" to={`/play/${s.id}`}>
                        Open session
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <div className="storage-footer">
        <HardDrive size={15} />
        <span>Everything stays on this computer.</span>
        <strong>{bytes(d.storageBytes)} of local media</strong>
        <span>·</span>
        <span>{d.completed} completed sessions</span>
      </div>
    </>
  );
}
export function GameLibrary() {
  const { data: games, error, isLoading } = useData("/games");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All games");
  const cats = [
    "All games",
    ...new Set(Object.values(registry).map((g) => g.category)),
  ];
  return (
    <>
      <PageTitle
        eyebrow="SOMETHING FOR EVERYONE"
        title="The game library"
        description="Big laughs, friendly rivalry, and a game for every kind of crowd."
      >
        <Badge tone="mint">{games?.length ?? 0} locally available games</Badge>
      </PageTitle>
      <div className="library-toolbar">
        <div className="tabs">
          {cats.map((c) => (
            <button
              className={c === category ? "active" : ""}
              key={c}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Find your next game…"
        />
      </div>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <div className="game-grid">
          {games
            ?.filter(
              (g: any) =>
                (category === "All games" || g.category === category) &&
                g.title.toLowerCase().includes(search.toLowerCase()),
            )
            .map((g: any, i: number) => (
              <GameCard key={g.id} game={g} index={i} />
            ))}
        </div>
      )}
      <div className="info-strip">
        <CalendarDays size={20} />
        <div>
          <strong>Better together, from start to finish.</strong>
          <p>
            Organize games into an event to keep your participants and results
            in one place.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/events">Plan an event</Link>
        </Button>
      </div>
    </>
  );
}

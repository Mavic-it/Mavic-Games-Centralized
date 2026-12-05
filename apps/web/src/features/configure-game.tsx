import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Circle,
  Gamepad2,
  Play,
  UsersRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  configSchema,
  registry,
  type GameConfig,
  type GameId,
} from "../../../../packages/shared/src";
import {
  Badge,
  Empty,
  ErrorBox,
  Field,
  Loading,
  PageTitle,
} from "../components/common";
import { Button } from "../components/ui/button";
import { queryClient, send, useData, useUI } from "../lib";
import { isLyricsQuestion } from "../../../../packages/shared/src/game-resources";
import { soundSettings } from "../../../../packages/shared/src/sound-settings";
import { SetupAdvanced } from "./setup-advanced";
import { SetupPlayers, SetupQuestions, SetupTeams } from "./game-setup-dialogs";
import { GameGuide, modeLabel } from "./game-flow";

type TeamDraft = {
  id: string;
  name: string;
  color: string;
  playerIds: string[];
};
const newTeam = (i: number): TeamDraft => ({
  id: crypto.randomUUID(),
  name: `Team ${String.fromCharCode(65 + i)}`,
  color: ["#a78bfa", "#52c7a9", "#f0b85b", "#f38bb4"][i % 4],
  playerIds: [],
});
function needsMedia(gameId: GameId, mode: string, question: any) {
  return (
    registry[gameId].media ||
    ["audio", "video", "image", "instrumental", "continue-singing"].includes(
      mode,
    ) ||
    ["audio", "video", "image"].includes(question.metadata?.mode)
  );
}
function questionReady(gameId: GameId, mode: string, question: any) {
  if (
    gameId === "sing-it-guess-it" &&
    ["lyrics", "lyrics-and-title"].includes(mode) &&
    !isLyricsQuestion(question)
  )
    return false;
  return (
    !needsMedia(gameId, mode, question) ||
    question.media.some((m: any) => m.role === "question" && !m.media?.archived)
  );
}
export function Configure() {
  const { gameId } = useParams();
  const [params] = useSearchParams();
  const eventId = params.get("event") ?? undefined;
  if (!registry[gameId as GameId])
    return <Empty title="Unknown game" text="Choose a game from Games." />;
  return (
    <GameSetup
      key={`${gameId}-${eventId}`}
      gameId={gameId as GameId}
      eventId={eventId}
    />
  );
}
function GameSetup({ gameId, eventId }: { gameId: GameId; eventId?: string }) {
  const g = registry[gameId];
  const navigate = useNavigate();
  const { data: games, error: gamesError } = useData("/games");
  const { data: settings, error: settingsError } = useData("/settings");
  const { data: players, error: playersError } = useData("/players?limit=1000");
  const { data: questions, error: questionsError } = useData(
    `/questions?gameId=${gameId}`,
  );
  const { data: packs } = useData("/question-packs");
  const { data: events, error: eventsError } = useData("/events");
  const { data: templates } = useData("/teams");
  const { data: media } = useData("/media");
  const [config, setConfig] = useState(
    configSchema.parse({ timer: g.timer, rounds: g.rounds, mode: g.modes[0] }),
  );
  const [ids, setIds] = useState<string[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [questionIds, setQuestionIds] = useState<string[]>([]);
  const [packId, setPackId] = useState("");
  const [teamCount, setTeamCount] = useState(gameId === "family-feud" ? 2 : 0);
  const [teamMode, setTeamMode] = useState("random");
  const [teams, setTeams] = useState<TeamDraft[]>([newTeam(0), newTeam(1)]);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [dialog, setDialog] = useState<
    "players" | "questions" | "teams" | "guide" | null
  >(null);
  const initialized = useRef({
    config: false,
    players: false,
    questions: false,
  });
  const event = events?.find((e: any) => e.id === eventId);
  useEffect(() => {
    if (!initialized.current.config && games && settings) {
      const defaults = games.find((v: any) => v.id === gameId)?.settings;
      setConfig(
        configSchema.parse({
          ...defaults,
          useQuestionPoints:
            gameId === "family-feud"
              ? (defaults?.useQuestionPoints ?? true)
              : false,
          mode: g.modes.includes(defaults?.mode) ? defaults.mode : g.modes[0],
          ...settings.display,
          volume: soundSettings(settings.sound).mediaVolume,
          sound:
            (settings.sound?.soundEffects ?? true) && (defaults?.sound ?? true),
        }),
      );
      initialized.current.config = true;
    }
  }, [games, settings, gameId]);
  useEffect(() => {
    if (!initialized.current.players && players && (!eventId || events)) {
      setIds(
        eventId
          ? players.items
              .filter((p: any) =>
                event?.players.some((ep: any) => ep.playerId === p.id),
              )
              .map((p: any) => p.id)
          : players.items.map((p: any) => p.id),
      );
      setExcluded(
        event?.players
          .filter((p: any) => p.excluded)
          .map((p: any) => p.playerId) ?? [],
      );
      initialized.current.players = true;
    }
  }, [players, events, event, eventId]);
  useEffect(() => {
    if (!initialized.current.questions && questions && games && settings) {
      const savedMode = games.find((v: any) => v.id === gameId)?.settings.mode;
      const mode = g.modes.includes(savedMode) ? savedMode : g.modes[0];
      setQuestionIds(
        questions
          .filter((q: any) => questionReady(gameId, mode, q))
          .slice(0, 100)
          .map((q: any) => q.id),
      );
      initialized.current.questions = true;
    }
  }, [questions, games, settings, gameId, g]);
  const update = (key: keyof GameConfig, value: unknown) =>
    setConfig((current) => ({ ...current, [key]: value }));
  const availablePlayers =
    players?.items.filter(
      (p: any) =>
        !eventId || event?.players.some((ep: any) => ep.playerId === p.id),
    ) ?? [];
  const eligibleIds = ids.filter((id) => !excluded.includes(id));
  const selectedQuestions =
    questions?.filter((q: any) => questionIds.includes(q.id)) ?? [];
  const missingMedia = selectedQuestions.some(
    (q: any) => !questionReady(gameId, config.mode, q),
  );
  const error =
    gamesError ||
    settingsError ||
    playersError ||
    questionsError ||
    (eventId && eventsError);
  if (error) return <ErrorBox error={error} />;
  if (!games || !settings || !players || !questions || (eventId && !events))
    return <Loading />;
  if (eventId && !event)
    return (
      <Empty
        title="Event not found"
        text="Return to Events and choose an event."
      />
    );
  const start = async () => {
    setBusy(true);
    setIssue("");
    let session: any;
    try {
      session = await send("/sessions", {
        gameId,
        eventId,
        config: configSchema.parse(config),
        playerIds: ids,
        excludedIds: excluded,
        questionIds,
        randomTeams: teamMode === "random" ? teamCount : 0,
        teams: teamCount
          ? teams.slice(0, teamCount).map((t) => ({
              ...t,
              playerIds: t.playerIds.filter((id) => eligibleIds.includes(id)),
            }))
          : [],
      });
    } catch (e) {
      setIssue((e as Error).message);
      setBusy(false);
      return;
    }
    try {
      await send(`/sessions/${session.id}/commands`, {
        id: crypto.randomUUID(),
        version: session.version,
        type: "start",
      });
    } catch {
      useUI
        .getState()
        .notify(
          "Your game was saved. Press Start game in the controller to begin.",
        );
    }
    void queryClient.invalidateQueries();
    navigate(`/play/${session.id}`);
  };
  const numberField = (
    key: keyof GameConfig,
    label: string,
    min = 0,
    max = 10000,
  ) => (
    <Field label={label} key={key}>
      <input
        required
        type="number"
        min={min}
        max={max}
        step={key === "volume" || key === "backgroundVolume" ? ".05" : "1"}
        value={config[key] as number}
        onChange={(e) => update(key, +e.target.value)}
      />
    </Field>
  );
  const assignedMissing = eligibleIds.filter(
    (id) => !teams.slice(0, teamCount).some((t) => t.playerIds.includes(id)),
  ).length;
  const teamsReady =
    !teamCount ||
    (eligibleIds.length >= teamCount &&
      teams.slice(0, teamCount).every((t) => t.name.trim()) &&
      (teamMode === "random" ||
        (!assignedMissing &&
          teams
            .slice(0, teamCount)
            .every((t) =>
              t.playerIds.some((id) => eligibleIds.includes(id)),
            ))));
  const optionsReady = configSchema.safeParse(config).success;
  const canStart =
    !!eligibleIds.length &&
    !!questionIds.length &&
    !missingMedia &&
    teamsReady &&
    optionsReady;
  const readyCount = questions.filter((q: any) =>
    questionReady(gameId, config.mode, q),
  ).length;
  const usedCount = Math.min(config.rounds, questionIds.length);
  return (
    <div className="game-setup-workspace">
      <PageTitle
        title={`${g.title} setup`}
        description={event?.name ?? "Quick play"}
      >
        <Button asChild variant="ghost">
          <Link to="/games">
            <ChevronLeft size={15} /> All games
          </Link>
        </Button>
        <Button variant="outline" onClick={() => setDialog("guide")}>
          <BookOpen size={16} /> How to play
        </Button>
      </PageTitle>
      <nav className="setup-step-links" aria-label="Game setup steps">
        <a href="#setup-players">
          <span>1</span>Players & teams
        </a>
        <a href="#setup-questions">
          <span>2</span>Questions
        </a>
        <a href="#setup-options">
          <span>3</span>Game options
        </a>
      </nav>
      <form
        className="game-setup-layout"
        onSubmit={(e) => {
          e.preventDefault();
          if (canStart && !busy) void start();
        }}
      >
        <fieldset disabled={busy} className="game-setup-sections">
          <section className="panel setup-step-card" id="setup-players">
            <header>
              <span className="setup-step-number">1</span>
              <div>
                <h2>Players & teams</h2>
                <p>Choose who plays and how they compete.</p>
              </div>
              <Badge tone={eligibleIds.length ? "mint" : "amber"}>
                {eligibleIds.length} included
              </Badge>
            </header>
            <div className="setup-step-body">
              <div className="setup-player-summary">
                <div>
                  <UsersRound size={23} />
                  <span>
                    <strong>{eligibleIds.length} players ready</strong>
                    <small>
                      {event
                        ? "From this event's roster"
                        : "From your active player list"}
                      {excluded.length ? ` · ${excluded.length} excluded` : ""}
                    </small>
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDialog("players")}
                  disabled={!availablePlayers.length}
                >
                  Edit participants
                </Button>
              </div>
              {!availablePlayers.length && (
                <div className="setup-empty">
                  <p>Add players before starting a game.</p>
                  <Link className="text-link" to="/players">
                    Open Players
                  </Link>
                </div>
              )}
              <div className="form-grid">
                <Field label="Competition">
                  <select
                    value={teamCount}
                    onChange={(e) => {
                      const n = +e.target.value;
                      setTeamCount(n);
                      setTeams(
                        Array.from(
                          { length: n },
                          (_, i) => teams[i] ?? newTeam(i),
                        ),
                      );
                    }}
                  >
                    {gameId !== "family-feud" && (
                      <option value="0">Individual players</option>
                    )}
                    {[2, 3, 4]
                      .filter((n) => gameId !== "family-feud" || n === 2)
                      .map((n) => (
                        <option key={n} value={n}>
                          {n} teams
                        </option>
                      ))}
                  </select>
                </Field>
                {teamCount > 0 && (
                  <Field label="Team assignment">
                    <select
                      value={teamMode}
                      onChange={(e) => setTeamMode(e.target.value)}
                    >
                      <option value="random">Random balanced teams</option>
                      <option value="manual">Assign manually</option>
                    </select>
                  </Field>
                )}
              </div>
              {teamCount > 0 && (
                <>
                  <div className="setup-team-names">
                    {teams.slice(0, teamCount).map((t, i) => (
                      <Field key={t.id} label={`Team ${i + 1} name`}>
                        <input
                          required
                          maxLength={150}
                          value={t.name}
                          onChange={(e) =>
                            setTeams(
                              teams.map((v, j) =>
                                i === j ? { ...v, name: e.target.value } : v,
                              ),
                            )
                          }
                        />
                      </Field>
                    ))}
                  </div>
                  {teamMode === "random" ? (
                    <p className="setup-supporting-text">
                      Players will be divided into balanced teams when you
                      start.
                    </p>
                  ) : (
                    <div className="setup-manual-summary">
                      <span>
                        {assignedMissing
                          ? `${assignedMissing} players need a team`
                          : "All selected players have a team"}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDialog("teams")}
                      >
                        Assign players
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
          <section className="panel setup-step-card" id="setup-questions">
            <header>
              <span className="setup-step-number">2</span>
              <div>
                <h2>Questions</h2>
                <p>Use a pack or choose your own selection.</p>
              </div>
              <Badge
                tone={questionIds.length && !missingMedia ? "mint" : "amber"}
              >
                {questionIds.length} selected
              </Badge>
            </header>
            <div className="setup-step-body">
              <Field label="Question pack">
                <select
                  value={packId}
                  onChange={(e) => {
                    setPackId(e.target.value);
                    const pack = packs?.find(
                      (p: any) => p.id === e.target.value,
                    );
                    setQuestionIds(
                      pack
                        ? pack.items
                            .filter((i: any) =>
                              questions.some((q: any) => q.id === i.questionId),
                            )
                            .slice(0, 100)
                            .map((i: any) => i.questionId)
                        : questions
                            .filter((q: any) =>
                              questionReady(gameId, config.mode, q),
                            )
                            .slice(0, 100)
                            .map((q: any) => q.id),
                    );
                  }}
                >
                  <option value="">Ready questions for this game</option>
                  {packs
                    ?.filter((p: any) =>
                      p.items.some((i: any) => i.question.gameId === gameId),
                    )
                    .map((p: any) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </Field>
              <div className="setup-question-summary">
                <span>
                  <strong>{usedCount}</strong>{" "}
                  {gameId === "pinoy-henyo"
                    ? "words"
                    : gameId === "sing-it-guess-it"
                      ? "songs"
                      : "questions"}{" "}
                  will be used · {readyCount} ready in your library
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDialog("questions")}
                  disabled={!questions.length}
                >
                  Choose questions
                </Button>
              </div>
              {(!questionIds.length || missingMedia) && (
                <div className="setup-readiness-note">
                  <BookOpen size={18} />
                  <div>
                    <strong>
                      {missingMedia
                        ? "Some selected questions are not ready"
                        : "Add playable questions to continue"}
                    </strong>
                    <p>
                      {gameId === "sing-it-guess-it"
                        ? "Songs need local audio, visible lyrics, missing lyrics and a cutoff time."
                        : g.media
                          ? "Add questions with a local recording for this game."
                          : "Choose ready questions or add them in Game Resources."}
                    </p>
                  </div>
                </div>
              )}
              <Link
                className="text-link setup-resource-link"
                to={`/resources?game=${gameId}`}
                aria-label={`Manage questions for ${g.title}`}
              >
                Manage questions <ArrowUpRight size={13} />
              </Link>
            </div>
          </section>
          <section className="panel setup-step-card" id="setup-options">
            <header>
              <span className="setup-step-number">3</span>
              <div>
                <h2>Game options</h2>
                <p>
                  Start with your saved defaults, then adjust what you need.
                </p>
              </div>
            </header>
            <div className="setup-step-body">
              {g.modes.length > 1 && (
                <Field label="Game mode">
                  <select
                    value={config.mode}
                    onChange={(e) => update("mode", e.target.value)}
                  >
                    {g.modes.map((mode) => (
                      <option key={mode} value={mode}>
                        {modeLabel(mode)}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <div className="form-grid">
                {numberField(
                  "rounds",
                  gameId === "flip-card-challenge" ? "Cards" : "Rounds",
                  1,
                  100,
                )}
                {numberField("timer", "Timer (seconds, 0 = off)", 0, 7200)}
              </div>
              {gameId === "sing-it-guess-it" && (
                <div className="form-grid">
                  {numberField("lyricsPoints", "Points for correct lyrics")}
                  {config.mode === "lyrics-and-title" &&
                    numberField("titlePoints", "Points for correct song title")}
                </div>
              )}
              {gameId === "flip-card-challenge" &&
                numberField("points", "Points per correct answer")}
              {gameId === "pinoy-henyo" && (
                <label className="toggle-row">
                  <span>Show secret word on projection</span>
                  <input
                    type="checkbox"
                    checked={config.henyoShowWord}
                    onChange={(e) => update("henyoShowWord", e.target.checked)}
                  />
                </label>
              )}
              {gameId === "family-feud" && (
                <p className="setup-supporting-text">
                  {config.maxStrikes} strikes per round · Stealing{" "}
                  {config.allowSteal ? "enabled" : "disabled"}
                </p>
              )}
              <SetupAdvanced
                gameId={gameId}
                config={config}
                update={update}
                numberField={numberField}
                media={media ?? []}
              />
            </div>
          </section>
        </fieldset>
        <aside className="panel setup-launch-panel">
          <div className="setup-launch-title">
            <Gamepad2 size={25} style={{ color: g.color }} />
            <div>
              <h2>Ready to play?</h2>
              <p>{g.title}</p>
            </div>
          </div>
          <ul className="setup-ready-checks">
            {[
              {
                ok: !!eligibleIds.length,
                title: `${eligibleIds.length} players included`,
                text: eligibleIds.length
                  ? teamCount
                    ? `${teamCount} ${teamMode === "random" ? "balanced" : "manual"} teams`
                    : "Individual players"
                  : "Choose at least one player.",
              },
              {
                ok: !!questionIds.length && !missingMedia,
                title: `${usedCount} playable questions`,
                text: !questionIds.length
                  ? "Add or select ready questions."
                  : missingMedia
                    ? "Review the questions marked not ready."
                    : "Your question selection is ready.",
              },
              {
                ok: teamsReady && optionsReady,
                title: "Game options",
                text: !teamsReady
                  ? "Assign every player and fill each team."
                  : !optionsReady
                    ? "Check the option values below."
                    : `${config.rounds} ${gameId === "flip-card-challenge" ? "cards" : "rounds"} · ${config.timer ? `${config.timer}s timer` : "No timer"}`,
              },
            ].map((check) => (
              <li key={check.title} className={check.ok ? "ready" : ""}>
                {check.ok ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                <div>
                  <strong>{check.title}</strong>
                  <small>{check.text}</small>
                </div>
              </li>
            ))}
          </ul>
          {issue && (
            <p role="alert" className="error-text">
              {issue}
            </p>
          )}
          <Button
            type="submit"
            className="full-width"
            disabled={busy || !canStart}
          >
            <Play size={17} />
            {busy ? "Starting…" : "Start game"}
          </Button>
          <p className="setup-launch-hint">
            The host controls open as soon as the game starts.
          </p>
        </aside>
      </form>
      {dialog === "players" && (
        <SetupPlayers
          players={availablePlayers}
          ids={ids}
          onChange={setIds}
          excluded={excluded}
          onExclude={setExcluded}
          lockedExcluded={
            event?.players
              .filter((p: any) => p.excluded)
              .map((p: any) => p.playerId) ?? []
          }
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "questions" && (
        <SetupQuestions
          questions={questions}
          ids={questionIds}
          onChange={setQuestionIds}
          isReady={(q) => questionReady(gameId, config.mode, q)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "teams" && (
        <SetupTeams
          teams={teams.slice(0, teamCount)}
          setTeams={setTeams}
          players={availablePlayers}
          eligibleIds={eligibleIds}
          templates={templates ?? []}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "guide" && (
        <GameGuide gameId={gameId} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

import { ChevronLeft, Play, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  configSchema,
  registry,
  type GameId,
} from "../../../../packages/shared/src";
import { Badge, Empty, ErrorBox, Field, PageTitle } from "../components/common";
import { Button } from "../components/ui/button";
import { act, send, useData } from "../lib";
import { GameArt } from "../pages-dashboard";
export function Configure() {
  const { gameId } = useParams();
  const g = registry[gameId as GameId];
  const [params] = useSearchParams();
  const eventId = params.get("event") ?? undefined;
  const { data: games } = useData("/games");
  const { data: globalSettings } = useData("/settings");
  const { data: players } = useData("/players?limit=1000");
  const { data: questions, error } = useData(`/questions?gameId=${gameId}`);
  const { data: packs } = useData("/question-packs");
  const { data: events } = useData("/events");
  const { data: templates } = useData("/teams");
  const { data: media } = useData("/media");
  const [config, setConfig] = useState(
    configSchema.parse({
      timer: g?.timer,
      rounds: g?.rounds,
      mode: g?.modes[0],
    }),
  );
  const [ids, setIds] = useState<string[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [questionIds, setQuestionIds] = useState<string[]>([]);
  const [teamCount, setTeamCount] = useState(g?.id === "family-feud" ? 2 : 0);
  const [teamMode, setTeamMode] = useState("random");
  const [teams, setTeams] = useState<any[]>([
    {
      id: crypto.randomUUID(),
      name: "Team A",
      color: "#a78bfa",
      playerIds: [],
    },
    {
      id: crypto.randomUUID(),
      name: "Team B",
      color: "#52c7a9",
      playerIds: [],
    },
  ]);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const v = games?.find((v: any) => v.id === gameId);
    if (v)
      setConfig(
        configSchema.parse({
          ...v.settings,
          ...(globalSettings?.display ?? {}),
          ...(globalSettings?.sound
            ? {
                volume: globalSettings.sound.volume,
                sound: globalSettings.sound.soundEffects,
              }
            : {}),
        }),
      );
  }, [games, gameId, globalSettings]);
  useEffect(() => {
    if (questions) setQuestionIds(questions.map((q: any) => q.id));
  }, [questions]);
  useEffect(() => {
    if (players) {
      setIds(players.items.map((p: any) => p.id));
      const ev = events?.find((e: any) => e.id === eventId);
      setExcluded(
        ev?.players
          .filter((p: any) => p.excluded)
          .map((p: any) => p.playerId) ?? [],
      );
    }
  }, [players, events, eventId]);
  if (!g) return <Empty title="Unknown game" />;
  const update = (key: string, value: any) =>
    setConfig({ ...config, [key]: value });
  return (
    <>
      <Link className="back-link" to="/games">
        <ChevronLeft size={15} /> Game library
      </Link>
      <PageTitle
        eyebrow="SET THE STAGE"
        title={`Let’s play ${g.title}`}
        description="A few details, then you’re ready to bring the room together."
      >
        <Badge tone="purple">
          {eventId
            ? events?.find((e: any) => e.id === eventId)?.name
            : "Quick play"}
        </Badge>
      </PageTitle>
      <div className="configure-grid">
        <div>
          <section className="panel">
            <div className="step-heading">
              <span>1</span>
              <div>
                <h2>Who’s playing?</h2>
                <p>
                  Players can decline without changing their permanent record.
                </p>
              </div>
            </div>
            <div className="section-heading">
              <strong>
                {ids.filter((id) => !excluded.includes(id)).length} included
              </strong>
              <div className="actions">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setIds(players?.items.map((p: any) => p.id) ?? []);
                  }}
                >
                  Select all
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setIds([])}>
                  Deselect all
                </Button>
              </div>
            </div>
            <div className="participant-grid">
              {players?.items.map((p: any) => (
                <div
                  key={p.id}
                  className={excluded.includes(p.id) ? "excluded" : ""}
                >
                  <label>
                    <input
                      type="checkbox"
                      checked={ids.includes(p.id)}
                      disabled={excluded.includes(p.id)}
                      onChange={(e) =>
                        setIds(
                          e.target.checked
                            ? [...ids, p.id]
                            : ids.filter((id) => id !== p.id),
                        )
                      }
                    />
                    {p.displayName}
                  </label>
                  <button
                    className="text-link"
                    onClick={() =>
                      setExcluded(
                        excluded.includes(p.id)
                          ? excluded.filter((id) => id !== p.id)
                          : [...excluded, p.id],
                      )
                    }
                  >
                    {excluded.includes(p.id) ? "Include" : "Exclude"}
                  </button>
                </div>
              ))}
            </div>
          </section>
          <section className="panel">
            <div className="step-heading">
              <span>2</span>
              <div>
                <h2>Pick your sides</h2>
                <p>Balanced random teams or accessible manual assignments.</p>
              </div>
            </div>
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
                        (_, i) =>
                          teams[i] ?? {
                            id: crypto.randomUUID(),
                            name: `Team ${String.fromCharCode(65 + i)}`,
                            color: ["#a78bfa", "#52c7a9", "#f0b85b", "#f38bb4"][
                              i % 4
                            ],
                            playerIds: [],
                          },
                      ),
                    );
                  }}
                >
                  {g.id !== "family-feud" && (
                    <option value="0">Individual players</option>
                  )}
                  {[2, 3, 4]
                    .filter((n) => g.id !== "family-feud" || n === 2)
                    .map((n) => (
                      <option key={n} value={n}>
                        {n} teams
                      </option>
                    ))}
                </select>
              </Field>
              {teamCount > 0 && (
                <Field label="Assignment method">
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
                <Field label="Load saved team templates">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const t = templates?.find(
                        (t: any) => t.id === e.target.value,
                      );
                      if (t)
                        setTeams([
                          ...teams.slice(0, -1),
                          {
                            id: crypto.randomUUID(),
                            name: t.name,
                            color: t.color,
                            playerIds: t.members.map((m: any) => m.playerId),
                          },
                        ]);
                    }}
                  >
                    <option value="">Choose template for last team</option>
                    {templates?.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </Field>
                {teams.slice(0, teamCount).map((t, i) => (
                  <div className="manual-team" key={t.id}>
                    <div className="form-grid">
                      <Field label="Team name">
                        <input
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
                      <Field label="Color">
                        <input
                          type="color"
                          value={t.color}
                          onChange={(e) =>
                            setTeams(
                              teams.map((v, j) =>
                                i === j ? { ...v, color: e.target.value } : v,
                              ),
                            )
                          }
                        />
                      </Field>
                    </div>
                    {teamMode === "manual" && (
                      <div className="check-list">
                        {players?.items
                          .filter(
                            (p: any) =>
                              ids.includes(p.id) && !excluded.includes(p.id),
                          )
                          .map((p: any) => (
                            <label key={p.id}>
                              <input
                                type="checkbox"
                                checked={t.playerIds.includes(p.id)}
                                onChange={(e) =>
                                  setTeams(
                                    teams.map((v, j) =>
                                      j === i
                                        ? {
                                            ...v,
                                            playerIds: e.target.checked
                                              ? [...v.playerIds, p.id]
                                              : v.playerIds.filter(
                                                  (id: string) => id !== p.id,
                                                ),
                                          }
                                        : {
                                            ...v,
                                            playerIds: v.playerIds.filter(
                                              (id: string) => id !== p.id,
                                            ),
                                          },
                                    ),
                                  )
                                }
                              />
                              {p.displayName}
                            </label>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}
          </section>
          <section className="panel">
            <div className="step-heading">
              <span>3</span>
              <div>
                <h2>Your question lineup</h2>
                <p>
                  Questions are saved as session snapshots. No repeats within a
                  session.
                </p>
              </div>
            </div>
            <Field label="Question pack">
              <select
                defaultValue=""
                onChange={(e) => {
                  const pack = packs?.find((p: any) => p.id === e.target.value);
                  setQuestionIds(
                    pack
                      ? pack.items
                          .filter((i: any) => i.question.gameId === gameId)
                          .map((i: any) => i.questionId)
                      : (questions?.map((q: any) => q.id) ?? []),
                  );
                }}
              >
                <option value="">All questions for this game</option>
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
            {error ? (
              <ErrorBox error={error} />
            ) : (
              <div className="question-selection">
                {questions?.map((q: any) => (
                  <label key={q.id}>
                    <input
                      type="checkbox"
                      checked={questionIds.includes(q.id)}
                      onChange={(e) =>
                        setQuestionIds(
                          e.target.checked
                            ? [...questionIds, q.id]
                            : questionIds.filter((id) => id !== q.id),
                        )
                      }
                    />
                    <span>
                      {q.text}
                      <small>
                        Private: {q.answers.map((a: any) => a.text).join(" · ")}
                      </small>
                    </span>
                    <Badge tone={g.media && !q.media.length ? "amber" : "mint"}>
                      {g.media && !q.media.length
                        ? "Needs media"
                        : `${q.points} pts`}
                    </Badge>
                  </label>
                ))}
              </div>
            )}
            <p className="muted">
              {questionIds.length} selected · Up to {config.rounds} will be used
            </p>
          </section>
        </div>
        <aside className="configure-aside">
          <GameArt gameId={g.id} />
          <section className="panel">
            <h2>Make it your game</h2>
            <Field label="Game title">
              <input
                value={config.title ?? g.title}
                onChange={(e) => update("title", e.target.value)}
              />
            </Field>
            <Field label="Game mode">
              <select
                value={config.mode}
                onChange={(e) => update("mode", e.target.value)}
              >
                {g.modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Field>
            <div className="form-grid">
              {[
                ["timer", "Timer (seconds, 0 = off)"],
                [
                  "rounds",
                  g.id === "flip-card-challenge"
                    ? "Cards"
                    : "Questions / rounds",
                ],
                ["points", "Default points"],
                ["penalty", "Wrong answer penalty"],
                ["multiplier", "Score multiplier"],
                ...(g.id === "family-feud"
                  ? [["maxStrikes", "Maximum strikes"]]
                  : []),
                ...(g.media ||
                g.id === "sing-it-guess-it" ||
                g.id === "guess-the-movie"
                  ? [
                      ["clipDuration", "Playback seconds"],
                      ["volume", "Volume (0–1)"],
                    ]
                  : []),
                ...(g.id === "flip-card-challenge"
                  ? [["columns", "Grid columns"]]
                  : []),
              ].map(([key, label]) => (
                <Field label={label} key={key}>
                  <input
                    type="number"
                    min="0"
                    step={key === "volume" ? ".1" : "1"}
                    value={(config as any)[key]}
                    onChange={(e) => update(key, +e.target.value)}
                  />
                </Field>
              ))}
            </div>
            <Field label="Projection theme">
              <select
                value={config.theme}
                onChange={(e) => update("theme", e.target.value)}
              >
                <option value="classic">Game signature</option>
                <option value="christmas">Christmas</option>
              </select>
            </Field>
            <Field label="When the timer expires">
              <select
                value={config.expirationAction}
                onChange={(e) => update("expirationAction", e.target.value)}
              >
                <option value="manual">Wait for the host</option>
                <option value="pause">Pause the game</option>
                <option value="reveal">Reveal the answer</option>
              </select>
            </Field>
            <Field label="Background music (optional)">
              <select
                value={config.backgroundMusicId ?? ""}
                onChange={(e) =>
                  update("backgroundMusicId", e.target.value || null)
                }
              >
                <option value="">No background music</option>
                {media
                  ?.filter(
                    (m: any) => m.mime.startsWith("audio") && !m.archived,
                  )
                  .map((m: any) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Background volume">
              <input
                type="number"
                min="0"
                max="1"
                step=".05"
                value={config.backgroundVolume}
                onChange={(e) => update("backgroundVolume", +e.target.value)}
              />
            </Field>
            <label className="toggle-row">
              <span>Use per-question points</span>
              <input
                type="checkbox"
                checked={config.useQuestionPoints}
                onChange={(e) => update("useQuestionPoints", e.target.checked)}
              />
            </label>
            <label className="toggle-row">
              <span>Shuffle questions</span>
              <input
                type="checkbox"
                checked={config.randomize}
                onChange={(e) => update("randomize", e.target.checked)}
              />
            </label>
            <label className="toggle-row">
              <span>Sound effects</span>
              <input
                type="checkbox"
                checked={config.sound}
                onChange={(e) => update("sound", e.target.checked)}
              />
            </label>
            <Button
              className="full-width"
              disabled={busy || !questionIds.length || !ids.length}
              onClick={async () => {
                setBusy(true);
                await act(async () => {
                  const parsed = configSchema.parse(config);
                  const s = await send("/sessions", {
                    gameId,
                    config: parsed,
                    playerIds: ids,
                    excludedIds: excluded,
                    questionIds,
                    eventId,
                    randomTeams: teamMode === "random" ? teamCount : 0,
                    teams:
                      teamCount > 0 && teamMode === "manual"
                        ? teams.slice(0, teamCount)
                        : [],
                  });
                  navigate(`/play/${s.id}`);
                }, "Session created — ready to play");
                setBusy(false);
              }}
            >
              <Play size={16} />
              {busy ? "Preparing session…" : "Create game session"}
            </Button>
            <p className="secure-note">
              <ShieldCheck size={14} /> Private answers stay on your host
              screen.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}

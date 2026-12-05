import {
  BookOpen,
  Check,
  ChevronLeft,
  Clock3,
  Eye,
  Flag,
  Minus,
  MonitorUp,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Square,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import {
  registry,
  type Command,
  type SessionState,
} from "../../../../packages/shared/src";
import { hostRegistry } from "../games";

import { Badge, ErrorBox, Loading, PageTitle } from "../components/common";
import { MediaOptions } from "../components/media-options";
import { Button } from "../components/ui/button";
import { api, send, useUI, useData } from "../lib";
import { Timer, useSession } from "./session-hooks";
import { isLyricsQuestion } from "../../../../packages/shared/src/game-resources";
import {
  GameFeedbackOverlay,
  useGameFeedback,
} from "../components/game-feedback-overlay";
import { MediaControls } from "../components/media-controls";
import { ConfirmationDialog } from "../components/confirmation-dialog";
import { HostScoreboard } from "./host-scoreboard";
import { GameGuide, RoundFlow } from "./game-flow";
import { audioMixer, useMixer } from "./audio-mixer";
import { useGameAudio } from "./game-audio";
export function Host() {
  const { sessionId } = useParams();
  const compact = useOutletContext<boolean>();
  const { data: settings } = useData("/settings");
  const shortcuts = {
    timer: settings?.system?.timerShortcut ?? "Space",
    reveal: settings?.system?.revealShortcut ?? "r",
    correct: settings?.system?.correctShortcut ?? "c",
    next: settings?.system?.nextShortcut ?? "n",
    pause: settings?.system?.pauseShortcut ?? "Escape",
  };
  const {
    data: session,
    setData,
    error,
    connected,
    projection,
    mediaReadiness,
  } = useSession(sessionId, "host");
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<"end" | "restart" | null>(
    null,
  );
  const [guide, setGuide] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioError = useMixer((state) => state.error);
  const s = session?.state as SessionState | undefined;
  useGameAudio(
    s,
    sessionId,
    soundEnabled,
    connected,
    session?.purpose === "picker",
  );
  const { feedback } = useGameFeedback({
    cue: s?.cue,
    sessionId,
    options: {
      feedbackOverlays: !projection && (s?.config.feedbackOverlays ?? true),
      feedbackDuration: s?.config.feedbackDuration ?? 1.5,
    },
  });
  const command = async (type: Command["type"], value?: Command["value"]) => {
    if (busy || !session) return;
    if (
      [
        "start",
        "resume",
        "media-play",
        "media-replay",
        "song-continue",
        "sound",
      ].includes(type)
    ) {
      audioMixer.arm();
      setSoundEnabled(true);
    }
    setBusy(true);
    try {
      const result = await send(`/sessions/${sessionId}/commands`, {
        id: crypto.randomUUID(),
        version: session.version,
        type,
        value,
      });
      setData(result);
    } catch (e) {
      useUI.getState().notify((e as Error).message);
      const latest = await api(`/sessions/${sessionId}`);
      setData(latest);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement)?.matches("input,textarea,select") ||
        (e.target as HTMLElement)?.closest('[role="dialog"]') ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      const pressed = e.key === " " ? "space" : e.key.toLowerCase();
      if (
        (pressed === "space" || pressed === "enter") &&
        (e.target as HTMLElement)?.closest("button, a, summary")
      )
        return;
      if (pressed === settings?.sound?.audioStopShortcut?.toLowerCase()) return;
      if (pressed === shortcuts.timer.toLowerCase()) {
        e.preventDefault();
        void command(s?.timer.deadline ? "timer-pause" : "timer-start");
      }
      const lyrics =
        s?.gameId === "sing-it-guess-it" &&
        isLyricsQuestion(s.questions[s.index]);
      if (pressed === shortcuts.reveal.toLowerCase())
        void command(lyrics ? "reveal-lyrics" : "reveal");
      if (pressed === shortcuts.correct.toLowerCase())
        void command(lyrics ? "lyrics-correct" : "correct");
      if (pressed === shortcuts.next.toLowerCase()) void command("next");
      if (pressed === shortcuts.pause.toLowerCase()) void command("pause");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  if (error) return <ErrorBox error={error} />;
  if (!s) return <Loading />;
  const q = s.questions[s.index];
  const g = registry[s.gameId];
  const ended = s.status === "completed";
  const GameHost = hostRegistry[s.gameId];
  const used = q && !!s.outcomes[q.id];
  const lyrics = s.gameId === "sing-it-guess-it" && isLyricsQuestion(q);
  const timerSeconds = lyrics
    ? (q.metadata.answerTimeLimit ?? s.config.timer)
    : (q?.timer ?? s.config.timer);
  const hasMedia = q?.media.some(
    (m) => m.role === "question" && /^(audio|video)\//.test(m.mime),
  );
  const control = (
    label: string,
    type: Command["type"],
    Icon: any,
    value?: Command["value"],
    variant: "default" | "outline" | "destructive" | "ghost" = "outline",
    disabled = false,
  ) => (
    <Button
      variant={variant}
      disabled={busy || disabled || ended}
      onClick={() => command(type, value)}
    >
      <Icon size={16} />
      {label}
    </Button>
  );
  if (ended) {
    const winners = s.targets.filter(
      (t) => t.score === Math.max(...s.targets.map((v) => v.score)),
    );
    return (
      <>
        <PageTitle
          title="Game complete"
          description={s.config.title ?? g.title}
        >
          <Button asChild>
            <Link to="/games">Play another game</Link>
          </Button>
        </PageTitle>
        <section className="panel">
          <h2>
            {winners.map((t) => t.name).join(" & ")}{" "}
            {winners.length > 1 ? "win" : "wins"}!
          </h2>
          {s.targets
            .slice()
            .sort((a, b) => b.score - a.score)
            .map((t) => (
              <div className="list-row" key={t.id}>
                <span>
                  <strong>{t.name}</strong>
                  <small>{t.members.map((m) => m.name).join(", ")}</small>
                </span>
                <strong>{t.score} points</strong>
              </div>
            ))}
          <div className="actions">
            <Button asChild variant="outline">
              <Link to="/results">View Results</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                window.open(`/display/${sessionId}`, "gamehub-projection")
              }
            >
              Open projection
            </Button>
          </div>
        </section>
      </>
    );
  }
  const gameControls = (
    <GameHost
      state={s}
      command={command}
      control={control}
      busy={busy}
      ended={ended}
    />
  );
  const feud = s.gameId === "family-feud";
  const gameControlsFirst =
    compact && (lyrics || s.gameId === "flip-card-challenge");
  const judgeActions = !lyrics && (
    <div className="host-judge-actions">
      {!(compact && feud) && (
        <h3>{feud ? "Judge & reveal" : "Judge the answer"}</h3>
      )}
      <div className="host-main-actions">
        {!feud &&
          control("Correct", "correct", Check, undefined, "default", used)}
        {control(
          feud ? "Wrong / strike" : "Incorrect",
          "incorrect",
          X,
          undefined,
          "destructive",
          !feud && used,
        )}
        {control(feud ? "Reveal all answers" : "Reveal answer", "reveal", Eye)}
        {q.metadata.artist && control("Reveal artist", "reveal-artist", Eye)}
        {q.media.some((m) => m.role === "reveal") &&
          control("Reveal image", "reveal-image", Eye)}
        {q.clue && control("Show clue", "clue", Eye)}
      </div>
    </div>
  );
  const roundNavigation = (
    <section
      className="panel host-round-navigation"
      aria-label="Round navigation"
    >
      <div className="host-navigation-heading">
        <h2>Round navigation</h2>
        <Badge>
          {Object.keys(s.outcomes).length} / {s.questions.length} completed
        </Badge>
      </div>
      <div className="actions wrap">
        {control(
          "Previous",
          "previous",
          ChevronLeft,
          undefined,
          "outline",
          s.index === 0,
        )}
        {control(
          "Next question",
          "next",
          SkipForward,
          undefined,
          "default",
          s.index === s.questions.length - 1,
        )}
        {control("Skip", "skip", SkipForward)}
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => setConfirmation("restart")}
        >
          <RotateCcw size={16} />
          Restart round
        </Button>
        <Button
          variant="destructive"
          disabled={busy}
          onClick={() => setConfirmation("end")}
        >
          <Flag size={16} />
          End game
        </Button>
      </div>
    </section>
  );
  return (
    <>
      {!projection && (
        <GameFeedbackOverlay
          cue={feedback}
          reducedMotion={s.config.reducedMotion}
        />
      )}
      <div className="host-workspace">
        <PageTitle
          title={s.config.title ?? g.title}
          description={`Question ${s.index + 1} of ${s.questions.length} · ${session.event?.name ?? "Quick play"}`}
        >
          <Button variant="ghost" onClick={() => setGuide(true)}>
            <BookOpen size={16} />
            How to play
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              window.open(
                `/display/${sessionId}`,
                "gamehub-projection",
                "popup,width=1280,height=720",
              )
            }
          >
            <MonitorUp size={16} /> Open projection
          </Button>
        </PageTitle>
        <div className="host-status">
          <div>
            <Radio size={16} />
            <strong>{s.status.toUpperCase()}</strong>
            <span className="host-connection" data-connected={connected}>
              {connected ? "Connected" : "Reconnecting…"}
            </span>
            <span className="host-connection" data-connected={projection}>
              {projection ? "Projection connected" : "Projection not connected"}
            </span>
          </div>
          <div className="actions wrap">
            {audioError && (
              <Button
                variant="outline"
                onClick={() => {
                  audioMixer.retry();
                  setSoundEnabled(true);
                }}
              >
                <Volume2 size={16} />
                Enable Sound
              </Button>
            )}
            {s.status === "ready"
              ? control("Start game", "start", Play, undefined, "default")
              : s.status === "playing"
                ? control("Pause game", "pause", Pause)
                : control("Resume game", "resume", Play, undefined, "default")}
            {(hasMedia || s.config.backgroundMusicId) &&
              control(
                s.media.muted ? "Unmute" : "Mute",
                "mute",
                s.media.muted ? Volume2 : VolumeX,
              )}
            <Button
              variant="ghost"
              disabled={busy || !s.undo.length}
              onClick={() => command("undo")}
            >
              <Undo2 size={16} /> Undo
            </Button>
          </div>
        </div>
        {!compact && <RoundFlow state={s} />}
        <div className="host-play-layout">
          <div className="host-play-main">
            <section className="panel question-control">
              <div className="section-heading">
                <Badge tone="purple">
                  <ShieldCheck size={12} /> HOST ONLY
                </Badge>
                <div className="actions">
                  <Badge>{q?.category}</Badge>
                  {used && <Badge tone="mint">Scored</Badge>}
                </div>
              </div>
              <h2>{q?.text}</h2>
              {compact && <RoundFlow state={s} />}
              {hasMedia && !lyrics && (
                <div className="host-playback">
                  <div className="section-heading">
                    <h3>Play the clue</h3>
                    <Badge>
                      {s.media.status === "playing" ? "Playing" : "Local media"}
                    </Badge>
                  </div>
                  <p className="host-panel-hint">
                    Playback uses the host’s sound output.
                  </p>
                  {audioError && (
                    <p role="status" className="error">
                      {audioError}
                    </p>
                  )}
                  {mediaReadiness &&
                    q.media.some((m) => m.id === mediaReadiness.mediaId) && (
                      <Badge
                        tone={
                          mediaReadiness.status === "ready" ? "mint" : "amber"
                        }
                      >
                        {mediaReadiness.status === "ready"
                          ? "Projection media ready"
                          : "Projection playback error"}
                      </Badge>
                    )}
                  <MediaControls command={command} disabled={busy} />
                  <details className="host-secondary">
                    <summary>
                      Playback settings · {s.config.clipDuration}s clip ·{" "}
                      {Math.round(s.config.volume * 100)}% volume
                    </summary>
                    <MediaOptions
                      key={q.id}
                      state={s}
                      command={command}
                      disabled={busy}
                    />
                  </details>
                </div>
              )}
              {gameControlsFirst && gameControls}
              {compact && feud && judgeActions}
              <div className={feud ? "feud-question-body" : undefined}>
                <div>
                  <p className="private-label">
                    <ShieldCheck size={13} /> Private{" "}
                    {s.gameId === "sing-it-guess-it"
                      ? "song for the singer"
                      : "answer"}{" "}
                    · Keep this screen off the projector
                  </p>
                  <div className="host-private-answers">
                    {q?.answers.map((a, i) => (
                      <div
                        className={`host-answer ${s.tiles.includes(i) || s.revealed ? "answer-shown" : ""}`}
                        key={i}
                      >
                        <span className="answer-rank">{a.rank}</span>
                        <div>
                          <strong>{a.text}</strong>
                          {a.alternatives.length > 0 && (
                            <small>
                              Also accept: {a.alternatives.join(", ")}
                            </small>
                          )}
                        </div>
                        {feud ? (
                          <>
                            <Badge>{a.points} pts</Badge>
                            <Button
                              size="sm"
                              variant={
                                s.tiles.includes(i) ? "ghost" : "outline"
                              }
                              disabled={
                                busy || s.tiles.includes(i) || s.roundAwarded
                              }
                              onClick={() => command("reveal-tile", i)}
                            >
                              <Eye size={14} />
                              {s.tiles.includes(i) ? "Revealed" : "Reveal"}
                            </Button>
                          </>
                        ) : (
                          <Badge tone={s.revealed ? "mint" : ""}>
                            {s.revealed
                              ? "Publicly revealed"
                              : "Hidden on projection"}
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                  {q?.metadata.artist && (
                    <p className="host-answer-meta">
                      Artist / version: <strong>{q.metadata.artist}</strong>
                    </p>
                  )}
                  {q?.clue && (
                    <div className="clue-box">
                      <strong>Clue:</strong> {q.clue}
                    </div>
                  )}
                </div>
                {!(compact && feud) && judgeActions}
                {!gameControlsFirst && gameControls}
              </div>
              {q?.metadata.demoSurvey && (
                <p className="host-panel-hint host-demo-note">
                  Survey scores are invented demonstration data.
                </p>
              )}
            </section>
            {!compact && roundNavigation}
            {s.questions[s.index + 1] && (
              <details className="host-up-next">
                <summary>Up next · host only</summary>
                <div className="upcoming">
                  <p>{s.questions[s.index + 1].text}</p>
                  <small>
                    {s.questions[s.index + 1].answers
                      .map((a) => a.text)
                      .join(" · ")}
                  </small>
                </div>
              </details>
            )}
          </div>
          <aside className="host-play-aside">
            {timerSeconds > 0 && (
              <section className="panel timer-panel">
                <div className="section-heading">
                  <h2>
                    <Clock3 size={17} /> Timer
                  </h2>
                  <Badge>{s.timer.deadline ? "Running" : "Paused"}</Badge>
                </div>
                <Timer timer={s.timer} />
                <div className="actions timer-actions">
                  {control(
                    s.timer.deadline ? "Pause" : "Start",
                    s.timer.deadline ? "timer-pause" : "timer-start",
                    s.timer.deadline ? Pause : Play,
                    undefined,
                    "default",
                    s.status !== "playing" ||
                      (lyrics &&
                        (s.performance?.stage ?? "listening") === "listening"),
                  )}
                  {control("Reset", "timer-reset", RotateCcw)}
                  <div className="actions time-adjust">
                    {control("−10 sec", "timer-adjust", Minus, -10)}
                    {control("+10 sec", "timer-adjust", Plus, 10)}
                  </div>
                </div>
                {lyrics &&
                  (s.performance?.stage ?? "listening") === "listening" && (
                    <p className="host-panel-hint">
                      The answer timer starts at the song's cutoff.
                    </p>
                  )}
              </section>
            )}
            {compact && roundNavigation}
            <HostScoreboard
              state={s}
              command={command}
              control={control}
              busy={busy}
              ended={ended}
            />
            <details className="panel host-tools">
              <summary>Projection & sound</summary>
              <div className="projection-modes">
                {control("Gameplay", "gameplay", Play)}
                {control("Standby", "standby", MonitorUp)}
              </div>
              {s.config.sound && (
                <div className="host-sound-tools">
                  <h3>Sound effects</h3>
                  <div className="actions wrap sound-buttons">
                    {control("Correct sound", "sound", Volume2, "correct")}
                    {control("Wrong sound", "sound", Volume2, "incorrect")}
                    {control("Celebration", "sound", Volume2, "applause")}
                    {control("Stop sounds", "sound-stop", Square)}
                  </div>
                </div>
              )}
              <p className="secure-note">
                <ShieldCheck size={15} />
                The audience receives only public game state.
              </p>
            </details>
            <details className="panel host-tools">
              <summary>Keyboard shortcuts</summary>
              <dl className="host-shortcuts">
                {Object.entries(shortcuts).map(([label, key]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      <kbd>{key}</kbd>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="host-panel-hint">
                Shortcuts pause while you type or use a dialog.
              </p>
            </details>
            <details className="panel host-tools">
              <summary>Recent actions</summary>
              <div className="activity-log">
                {s.log.slice(0, 8).map((l, i) => (
                  <p key={i}>
                    {l.split(" · ")[1]}
                    <small>
                      {new Date(l.split(" · ")[0]).toLocaleTimeString()}
                    </small>
                  </p>
                ))}
                {!s.log.length && <p>Ready for your first move.</p>}
              </div>
            </details>
          </aside>
        </div>
      </div>
      {guide && <GameGuide gameId={s.gameId} onClose={() => setGuide(false)} />}
      {confirmation && (
        <ConfirmationDialog
          title={confirmation === "end" ? "End game?" : "Restart round?"}
          description={
            confirmation === "end"
              ? "End this game and save the final standings?"
              : "Restart this question? Existing points stay unchanged; use Undo to reverse points first."
          }
          confirmLabel={confirmation === "end" ? "End game" : "Restart round"}
          destructive={confirmation === "end"}
          onClose={() => setConfirmation(null)}
          onConfirm={async () => {
            await command(confirmation);
            return true;
          }}
        />
      )}
    </>
  );
}

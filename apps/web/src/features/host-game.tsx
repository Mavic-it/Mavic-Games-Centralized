import {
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
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  registry,
  type Command,
  type SessionState,
} from "../../../../packages/shared/src";
import { hostRegistry } from "../games";

import {
  Badge,
  ErrorBox,
  Field,
  Loading,
  PageTitle,
} from "../components/common";
import { MediaOptions } from "../components/media-options";
import { Button } from "../components/ui/button";
import { api, send, useUI, useData } from "../lib";
import { Timer, useSession } from "./session-hooks";
export function Host() {
  const { sessionId } = useParams();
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
  const [adjust, setAdjust] = useState(10);
  const s = session?.state as SessionState | undefined;
  const command = async (type: Command["type"], value?: Command["value"]) => {
    if (busy || !session) return;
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
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      const pressed = e.key === " " ? "space" : e.key.toLowerCase();
      if (pressed === shortcuts.timer.toLowerCase()) {
        e.preventDefault();
        void command(s?.timer.deadline ? "timer-pause" : "timer-start");
      }
      if (pressed === shortcuts.reveal.toLowerCase()) void command("reveal");
      if (pressed === shortcuts.correct.toLowerCase()) void command("correct");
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
  return (
    <>
      <PageTitle
        eyebrow="YOU’RE IN CONTROL"
        title={s.config.title ?? g.title}
        description={`Question ${s.index + 1} of ${s.questions.length} · ${session.event?.name ?? "Quick play"} · Host-only answers below`}
      >
        <Badge tone={connected ? "mint" : "amber"}>
          {connected ? "Connected" : "Reconnecting…"}
        </Badge>
        <Badge tone={projection ? "mint" : "amber"}>
          {projection ? "Projection connected" : "Projection not connected"}
        </Badge>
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
          <span>Version {session.version}</span>
        </div>
        <div className="actions">
          {s.status === "ready"
            ? control("Start game", "start", Play, undefined, "default")
            : s.status === "playing"
              ? control(
                  "Emergency pause",
                  "pause",
                  Pause,
                  undefined,
                  "destructive",
                )
              : control("Resume game", "resume", Play, undefined, "default")}
          {control("Standby", "standby", MonitorUp)}
          {control(
            s.media.muted ? "Unmute" : "Emergency mute",
            "mute",
            s.media.muted ? Volume2 : VolumeX,
          )}
          <Button
            variant="outline"
            disabled={busy || ended || !s.undo.length}
            onClick={() => command("undo")}
          >
            <Undo2 size={16} /> Undo
          </Button>
        </div>
      </div>
      <div className="host-grid">
        <div>
          <section className="panel question-control">
            <div className="section-heading">
              <Badge tone="purple">
                <ShieldCheck size={12} /> HOST ONLY
              </Badge>
              <Badge>{q?.category}</Badge>
            </div>
            <h2>{q?.text}</h2>
            <p className="private-label">
              PRIVATE{" "}
              {s.gameId === "sing-it-guess-it"
                ? "SONG FOR THE SINGER"
                : "ANSWER"}{" "}
              · Keep this screen off the projector
            </p>
            {q?.answers.map((a, i) => (
              <div
                className={`host-answer ${s.tiles.includes(i) || s.revealed ? "answer-shown" : ""}`}
                key={i}
              >
                <span className="answer-rank">{a.rank}</span>
                <div>
                  <strong>{a.text}</strong>
                  {a.alternatives.length > 0 && (
                    <small>Also accept: {a.alternatives.join(", ")}</small>
                  )}
                </div>
                {s.gameId === "family-feud" ? (
                  <>
                    <Badge>{a.points} pts</Badge>
                    <Button
                      size="sm"
                      variant={s.tiles.includes(i) ? "ghost" : "outline"}
                      disabled={
                        busy || ended || s.tiles.includes(i) || s.roundAwarded
                      }
                      onClick={() => command("reveal-tile", i)}
                    >
                      <Eye size={14} />
                      {s.tiles.includes(i) ? "Revealed" : "Reveal"}
                    </Button>
                  </>
                ) : (
                  <Badge tone={s.revealed ? "mint" : ""}>
                    {s.revealed ? "Publicly revealed" : "Hidden on projection"}
                  </Badge>
                )}
              </div>
            ))}
            {q?.metadata.artist && (
              <p>
                Artist / version: <strong>{q.metadata.artist}</strong>
              </p>
            )}
            {q?.metadata.demoSurvey && (
              <div className="note">
                Survey scores are invented demonstration data.
              </div>
            )}
            {q?.clue && (
              <div className="clue-box">
                <strong>Clue:</strong> {q.clue}
              </div>
            )}
            <div className="host-main-actions">
              {s.gameId !== "family-feud" &&
                control(
                  "Correct",
                  "correct",
                  Check,
                  undefined,
                  "default",
                  used,
                )}
              {control(
                s.gameId === "family-feud" ? "Wrong / strike" : "Incorrect",
                "incorrect",
                X,
                undefined,
                "destructive",
                s.gameId !== "family-feud" && used,
              )}
              {control(
                s.gameId === "family-feud"
                  ? "Reveal all answers"
                  : "Reveal answer",
                "reveal",
                Eye,
              )}
              {s.gameId !== "family-feud" &&
                control("Reveal title / name", "reveal-title", Eye)}
              {q.metadata.artist &&
                control("Reveal artist", "reveal-artist", Eye)}
              {q.media.some((m) => m.role === "reveal") &&
                control("Reveal image", "reveal-image", Eye)}
              {control(
                "Show clue",
                "clue",
                Eye,
                undefined,
                "outline",
                !q?.clue,
              )}
              {control(
                "Skip",
                "skip",
                SkipForward,
                undefined,
                "outline",
                false,
              )}
            </div>

            <GameHost
              state={s}
              command={command}
              control={control}
              busy={busy}
              ended={ended}
            />
          </section>
          <section className="panel">
            <div className="section-heading">
              <h2>Scoreboard</h2>
              {control("Show standings", "scoreboard", Eye)}
            </div>
            <div className="host-scores">
              {s.targets.map((t) => (
                <button
                  key={t.id}
                  style={{ "--team-color": t.color } as React.CSSProperties}
                  className={s.active === t.id ? "selected" : ""}
                  disabled={ended}
                  onClick={() => command("active", t.id)}
                >
                  <span>{t.name}</span>
                  <strong>{t.score}</strong>
                  <small>{t.members.map((m) => m.name).join(", ")}</small>
                  {s.active === t.id && <Badge tone="purple">Active</Badge>}
                </button>
              ))}
            </div>
            <div className="score-adjust">
              <Field label="Manual score adjustment">
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={adjust}
                  onChange={(e) => setAdjust(+e.target.value)}
                />
              </Field>
              {control("Add", "score", Plus, adjust)}
              {control("Deduct", "score", Minus, -adjust)}
            </div>
          </section>
          <section className="panel">
            <div className="section-heading">
              <h2>Round navigation</h2>
              <Badge>{Object.keys(s.outcomes).length} completed</Badge>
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
              <Button
                variant="outline"
                disabled={ended}
                onClick={() => {
                  if (
                    confirm(
                      "Restart this question? Existing points stay unchanged; use Undo to reverse points first.",
                    )
                  )
                    command("restart");
                }}
              >
                <RotateCcw size={16} />
                Restart round
              </Button>
              <Button
                variant="destructive"
                disabled={ended}
                onClick={() => {
                  if (confirm("End this game and save the final standings?"))
                    command("end");
                }}
              >
                <Flag size={16} /> End game
              </Button>
            </div>
            {s.questions[s.index + 1] && (
              <div className="upcoming">
                <span>UP NEXT · HOST ONLY</span>
                <p>{s.questions[s.index + 1].text}</p>
                <small>
                  {s.questions[s.index + 1].answers
                    .map((a) => a.text)
                    .join(" · ")}
                </small>
              </div>
            )}
          </section>
        </div>
        <aside>
          <section className="panel timer-panel">
            <div className="section-heading">
              <h2>
                <Clock3 size={17} /> Timer
              </h2>
              <Badge>{s.timer.deadline ? "Running" : "Paused"}</Badge>
            </div>
            <Timer timer={s.timer} />
            <div className="actions">
              {control(
                s.timer.deadline ? "Pause" : "Start",
                s.timer.deadline ? "timer-pause" : "timer-start",
                s.timer.deadline ? Pause : Play,
                undefined,
                "default",
                s.status !== "playing",
              )}
              {control("Reset", "timer-reset", RotateCcw)}
            </div>
            <div className="actions time-adjust">
              {control("−10 sec", "timer-adjust", Minus, -10)}
              {control("+10 sec", "timer-adjust", Plus, 10)}
            </div>
            <small>
              Space: timer · R: reveal · C: correct · N: next · Esc: pause
            </small>
          </section>
          <section className="panel">
            <div className="section-heading">
              <h2>Local playback</h2>
              <Badge
                tone={
                  q?.media.some((m) => m.role === "question") ? "mint" : "amber"
                }
              >
                {q?.media.some((m) => m.role === "question")
                  ? "Media assigned"
                  : "No media assigned"}
              </Badge>
            </div>
            {mediaReadiness &&
              q.media.some((m) => m.id === mediaReadiness.mediaId) && (
                <Badge
                  tone={mediaReadiness.status === "ready" ? "mint" : "amber"}
                >
                  {mediaReadiness.status === "ready"
                    ? "Projection media ready"
                    : "Projection playback error"}
                </Badge>
              )}
            <p>
              Audio plays from the projection window. Enable its audio before
              starting.
            </p>
            <div className="actions wrap">
              {control(
                "Play / replay",
                "media-play",
                Play,
                undefined,
                "default",
                !q?.media.some((m) => m.role === "question"),
              )}
              {control("Pause", "media-pause", Pause)}
              {control("Stop", "media-stop", Square)}
            </div>
            <MediaOptions
              key={q.id}
              state={s}
              command={command}
              disabled={busy || ended}
            />
            <p className="muted">
              Clip: {s.config.clipDuration}s · Volume:{" "}
              {Math.round(s.config.volume * 100)}%
            </p>
          </section>
          <section className="panel">
            <h2>Projection modes</h2>
            <div className="projection-modes">
              {control("Gameplay", "gameplay", Play)}
              {control("Standby", "standby", MonitorUp)}
              {control("Scoreboard", "scoreboard", Users)}
            </div>
            <div className="actions wrap sound-buttons">
              {control("Correct sound", "sound", Volume2, "correct")}
              {control("Wrong sound", "sound", Volume2, "incorrect")}
              {control("Celebration", "sound", Volume2, "applause")}
              {control("Stop sounds", "sound-stop", Square)}
            </div>
            <p className="secure-note">
              <ShieldCheck size={15} /> The audience receives only public game
              state.
            </p>
          </section>
          <section className="panel">
            <h2>Recent actions</h2>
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
          </section>
        </aside>
      </div>
    </>
  );
}

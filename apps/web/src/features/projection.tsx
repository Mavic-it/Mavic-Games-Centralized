import { Maximize, Pause } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import type { PublicState } from "../../../../packages/game-engine/src";
import { registry } from "../../../../packages/shared/src";
import { ErrorBox } from "../components/common";
import { PickerReveal } from "../components/picker-reveal";
import { projectionRegistry } from "../games";
import { Timer, useSession } from "./session-hooks";
import {
  GameFeedbackOverlay,
  useGameFeedback,
} from "../components/game-feedback-overlay";
export function Projection() {
  const { sessionId } = useParams();
  const { data, error, connected, reportMediaReady } = useSession(
    sessionId,
    "display",
  );
  const s = data as PublicState | null;
  const { feedback } = useGameFeedback({
    cue: s?.cue,
    sessionId,
    options: {
      feedbackOverlays: s?.feedbackOverlays ?? true,
      feedbackDuration: s?.feedbackDuration ?? 1.5,
    },
  });
  const [playbackError, setPlaybackError] = useState("");
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const offset = useRef(0);
  useEffect(() => {
    if (s) offset.current = s.serverNow - Date.now();
  }, [s]);
  const q = s?.question;
  const m = q?.media.find((item) => item.role === "question");
  useEffect(() => {
    if (!s || !video || !m) return;
    const end =
      s.performance?.stage === "listening"
        ? m.start + (s.performance.stopPosition ?? 0)
        : s.performance
          ? (m.end ?? Infinity)
          : Math.min(m.end ?? Infinity, m.start + s.clipDuration);
    const apply = () => {
      const elapsed =
        s.media.status === "playing"
          ? Math.max(0, Date.now() + offset.current - s.media.changedAt) / 1000
          : 0;
      const position = m.start + s.media.position + elapsed;
      if (video.readyState && Math.abs(video.currentTime - position) > 0.25)
        video.currentTime = Math.min(position, end);
      if (s.media.status === "playing" && position < end)
        void video
          .play()
          .catch(() => setPlaybackError("This video cannot be displayed."));
      else video.pause();
    };
    apply();
    video.addEventListener("loadedmetadata", apply);
    const interval = setInterval(apply, 250);
    return () => {
      clearInterval(interval);
      video.removeEventListener("loadedmetadata", apply);
    };
  }, [s?.media, s?.performance, s?.clipDuration, m, video]);
  const fullscreen = () =>
    document.documentElement.requestFullscreen().catch(() => {});
  if (error)
    return (
      <div className="projection">
        <ErrorBox error={error} />
      </div>
    );
  if (!s)
    return (
      <div className="projection projection-standby">
        <div className="projection-brand">
          game<span>hub</span>
        </div>
        <p>Your next great moment is coming.</p>
        <small>
          {sessionId === "standby"
            ? "Launch a game and open its projection from the host controller."
            : "Connecting to the local event…"}
        </small>
        <button className="projection-fullscreen" onClick={fullscreen}>
          <Maximize /> Fullscreen
        </button>
      </div>
    );
  const g = registry[s.gameId];
  const active = s.targets.find((t) => t.id === s.active);
  const GameProjection = projectionRegistry[s.gameId];
  const winner = [...s.targets].sort((a, b) => b.score - a.score);
  const winners = winner.filter((t) => t.score === winner[0]?.score);
  return (
    <div
      className={`projection projection-${s.gameId} ${s.theme === "christmas" ? "projection-christmas" : ""} ${s.reducedMotion ? "reduce-motion" : ""}`}
      style={{ "--game-color": g.color } as React.CSSProperties}
    >
      <div className="projection-backdrop" />
      <GameFeedbackOverlay cue={feedback} reducedMotion={s.reducedMotion} />
      {s.upcomingMedia.map((media) =>
        media.mime.startsWith("audio") ? (
          <audio
            key={media.id}
            preload="auto"
            src={`/api/display/${sessionId}/media/${media.id}`}
          />
        ) : media.mime.startsWith("video") ? (
          <video
            key={media.id}
            style={{ display: "none" }}
            preload="metadata"
            src={`/api/display/${sessionId}/media/${media.id}`}
          />
        ) : null,
      )}
      <header className="projection-header">
        <div className="projection-brand">
          game<span>hub</span>
        </div>
        <span>{s.title ?? g.title}</span>
        <span className="projection-round">
          {s.total ? `${s.index + 1} / ${s.total}` : "RANDOM DRAW"}
        </span>
      </header>
      <AnimatePresence mode="wait">
        <motion.div
          className="projection-body"
          key={`${s.screen}-${s.index}-${s.status}`}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
        >
          {s.screen === "standby" ? (
            <div className="projection-center">
              <span className="projection-eyebrow">
                {s.eventName ?? "THE ROOM IS YOURS"}
              </span>
              {s.eventLogoId && (
                <img
                  className="projection-event-logo"
                  alt="Event logo"
                  src={`/api/display/${sessionId}/media/${s.eventLogoId}`}
                />
              )}
              <h1>{s.title ?? g.title}</h1>
              <p>Get your team together. We’re about to begin.</p>
              <div className="projection-ready">
                ✦ &nbsp; GOOD TIMES AHEAD &nbsp; ✦
              </div>
            </div>
          ) : s.status === "paused" ? (
            <div className="projection-center">
              <Pause size={70} />
              <h1>Let’s take a moment.</h1>
              <p>We’ll be right back.</p>
              <Timer timer={s.timer} serverNow={s.serverNow} large />
            </div>
          ) : s.screen === "winner" ? (
            <div className="projection-center winner-stage">
              <div className="celebration-stars">✦ ✧ ✦ ✧ ✦</div>
              <span className="projection-eyebrow">
                A ROUND OF APPLAUSE FOR
              </span>
              <h1>{winners.map((t) => t.name).join(" & ")}</h1>
              <p>
                {winner[0]?.score ?? 0} points ·{" "}
                {winners.length > 1 ? "It’s a tie!" : "The winners!"}
              </p>
              <div className="confetti">
                {Array.from({ length: 30 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      left: `${i * 3.4}%`,
                      animationDelay: `${(i % 7) * 0.3}s`,
                      background: ["#c4a4ff", "#f6cc6b", "#61dac1", "#ff94b7"][
                        i % 4
                      ],
                    }}
                  />
                ))}
              </div>
            </div>
          ) : s.screen === "scoreboard" ? (
            <div className="projection-center">
              <span className="projection-eyebrow">
                A LITTLE FRIENDLY RIVALRY
              </span>
              <h1>The standings</h1>
              <div className="projection-standings">
                {winner.map((t, i) => (
                  <div key={t.id}>
                    <span>{i + 1}</span>
                    <strong>{t.name}</strong>
                    <b>{t.score}</b>
                  </div>
                ))}
              </div>
            </div>
          ) : s.screen === "picker" ? (
            <div className="projection-center picker-result">
              <span className="projection-eyebrow">
                YOUR MOMENT IN THE SPOTLIGHT
              </span>
              <PickerReveal
                selected={s.picker}
                revealAt={s.pickerRevealAt}
                projection
              />
              <p>Let’s hear it for them!</p>
            </div>
          ) : s.screen === "board" && s.gameId === "flip-card-challenge" ? (
            <div
              className="projection-card-board"
              style={{ gridTemplateColumns: `repeat(${s.columns},1fr)` }}
            >
              {s.cards.map((c) => (
                <motion.div
                  key={c.number}
                  className={`projection-mystery-card ${c.state}`}
                  initial={{ rotateY: 90 }}
                  animate={{ rotateY: 0 }}
                >
                  <strong>{c.number}</strong>
                  <small>
                    {c.state === "unopened"
                      ? s.mode === "difficulty"
                        ? c.difficulty
                        : c.category
                      : c.state}
                  </small>
                  <span>{c.points} pts</span>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="projection-gameplay">
              <div className="projection-question-meta">
                <span>{q?.category}</span>
                <span>
                  {active?.name}
                  {s.singer ? ` · Singer: ${s.singer}` : ""}
                </span>
              </div>
              <GameProjection state={s} sessionId={sessionId!} />
              {m &&
                (m.mime.startsWith("audio") ? (
                  <audio
                    src={`/api/display/${sessionId}/media/${m.id}`}
                    preload="auto"
                    onCanPlay={() => {
                      setPlaybackError("");
                      reportMediaReady(m.id, "ready");
                    }}
                    onError={() =>
                      setPlaybackError(
                        "This media cannot be played. The host can skip the question.",
                      )
                    }
                  />
                ) : m.mime.startsWith("video") ? (
                  <video
                    className="projection-video"
                    onCanPlay={() => {
                      setPlaybackError("");
                      reportMediaReady(m.id, "ready");
                    }}
                    ref={setVideo}
                    muted
                    playsInline
                    src={`/api/display/${sessionId}/media/${m.id}`}
                    preload="auto"
                    onError={() =>
                      setPlaybackError(
                        "Video unavailable or unsupported encoding.",
                      )
                    }
                  />
                ) : (
                  <img
                    className="projection-question-image"
                    onLoad={() => reportMediaReady(m.id, "ready")}
                    onError={() => reportMediaReady(m.id, "error")}
                    src={`/api/display/${sessionId}/media/${m.id}`}
                    alt="Question visual"
                  />
                ))}
              {playbackError && (
                <p className="projection-media-error">{playbackError}</p>
              )}
              <Timer timer={s.timer} serverNow={s.serverNow} large />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      <footer className="projection-scores">
        {s.targets.slice(0, 8).map((t) => (
          <div
            key={t.id}
            className={t.id === s.active ? "active" : ""}
            style={{ borderColor: t.color }}
          >
            <span>{t.name}</span>
            <motion.strong
              key={t.score}
              initial={{ scale: 1.3 }}
              animate={{ scale: 1 }}
            >
              {t.score}
            </motion.strong>
          </div>
        ))}
      </footer>
      <div className="projection-utilities">
        {!connected && <span>Reconnecting?</span>}
        <button title="Fullscreen" aria-label="Fullscreen" onClick={fullscreen}>
          <Maximize size={15} />
        </button>
      </div>
    </div>
  );
}

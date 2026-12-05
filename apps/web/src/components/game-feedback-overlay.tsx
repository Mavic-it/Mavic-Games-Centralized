import { Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SessionState } from "../../../../packages/shared/src";
export type FeedbackOptions = {
  feedbackOverlays: boolean;
  feedbackDuration: number;
};
export function useGameFeedback({
  cue,
  options,
  sessionId,
}: {
  cue: SessionState["cue"] | null | undefined;
  options: FeedbackOptions;
  sessionId: string | undefined;
}) {
  const [feedback, setFeedback] = useState<SessionState["cue"] | null>(null);
  const seen = useRef("");
  const dismissal = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!cue || !sessionId) return;
    const key = `${sessionId}:${cue.id ?? `${cue.kind}:${cue.at}`}`;
    if (seen.current === key) return;
    seen.current = key;
    if (dismissal.current) clearTimeout(dismissal.current);
    setFeedback(null);
    if (!cue.feedback || !options.feedbackOverlays) return;
    const remaining = options.feedbackDuration * 1000 - (Date.now() - cue.at);
    const stored = `gamehub-feedback:${sessionId}`;
    let history: string[] = [];
    try {
      const value = sessionStorage.getItem(stored);
      if (value) {
        const parsed = JSON.parse(value);
        history = Array.isArray(parsed) ? parsed : [value];
      }
    } catch {
      history = [sessionStorage.getItem(stored) ?? ""];
    }
    if (remaining <= 0 || history.includes(key)) return;
    sessionStorage.setItem(
      stored,
      JSON.stringify([...history.slice(-99), key]),
    );
    setFeedback(cue);
    dismissal.current = setTimeout(() => {
      setFeedback(null);
    }, remaining);
  }, [cue, options, sessionId]);
  useEffect(
    () => () => {
      if (dismissal.current) clearTimeout(dismissal.current);
    },
    [],
  );
  return { feedback };
}
export function GameFeedbackOverlay({
  cue,
  reducedMotion = false,
}: {
  cue: SessionState["cue"] | null;
  reducedMotion?: boolean;
}) {
  if (!cue) return null;
  const correct = cue.kind === "correct";
  const Icon = correct ? Check : X;
  return (
    <div
      key={cue.id ?? cue.at}
      role="status"
      aria-live="polite"
      aria-label={correct ? "Correct feedback" : "Incorrect feedback"}
      data-feedback-id={cue.id ?? cue.at}
      className={`feedback-overlay ${correct ? "correct-feedback" : "incorrect-feedback"} ${reducedMotion ? "feedback-reduced" : ""}`}
    >
      <div className="feedback-content">
        <div className="feedback-symbol">
          <Icon aria-hidden="true" strokeWidth={4} />
        </div>
        <strong>{correct ? "CORRECT!" : "WRONG ANSWER!"}</strong>
        {correct && (cue.points ?? 0) > 0 && <p>+{cue.points} POINTS</p>}
      </div>
    </div>
  );
}

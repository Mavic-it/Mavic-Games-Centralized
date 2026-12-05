# Game engine

`initialState` builds a persisted game snapshot; `applyCommand` validates and transitions it. The engine is deterministic except server-generated shuffles. State includes phase, active target, question index, outcomes, scores, timer, playback position, revealed tiles, draw history and bounded undo.

The database adapter wraps transitions in a serializable transaction. A command UUID can be safely retried. The expected state version prevents two concurrent host actions from silently overwriting each other. Score changes and command history commit together.

Timers use `deadline = serverTime + remainingMilliseconds`. Pause stores time left. Browser countdowns render against server time rather than issuing independent gameplay decisions. Expiration is persisted by the server and can wait for the host, pause the game or reveal the answer according to configuration. It never awards points automatically. Restarting the process pauses all active sessions using the last persisted duration rather than letting an absent host lose time.

Family Feud tracks ranked tile reveals, a round bank, multiplier, strike limit, play/pass, active team, steal outcome and a one-time round award. Reveal-all deliberately adds no points. Undo can reverse scoring and accidental reveals. Restarting a scored round is rejected until scoring is undone.

Audio/movie games share manual correct/incorrect validation, per-question outcomes, scoring, clues and reveal actions. Song mode controls title/artist reveal. Flip cards reject completed cards and require selecting a card before scoring. Henyo tracks guesser/responder roles, optional word visibility and Oo/Hindi/Pwede responses. Its hidden word is omitted from the audience payload.

Lyrics completion transitions are isolated in `packages/game-engine/src/lyrics.ts`. A listening song reaches an authoritative cutoff, pauses, enters answering and starts the configured answer timer. Lyrics and optional title judgments are tracked separately, preventing duplicate awards and participant changes halfway through a combined question. Reveal lyrics/title and playback continuation remain separate actions. Timer expiry never reveals missing lyrics. Legacy singing snapshots retain their earlier flow.

Correct/incorrect commands carry unique persisted feedback cue IDs, timestamps and optional point deltas. The shared browser hook renders/dismisses feedback, suppresses repeat cues and plays custom or bundled sounds. Socket.IO assigns one audio owner, preferring projection over host; feedback itself never changes a score. The server checks automatic media cutoff and timer transitions every 100ms, while projection bounds playback locally for more precise stopping.

Per-game schemas and rules live under `packages/shared/src/games/<id>`. Audience components live under `apps/web/src/games/<id>`. Common host controls share the same command service. The public serializer is an allowlist and is tested for answer, filename and alternate-answer leaks.

# Game engine

`initialState` builds a persisted game snapshot; `applyCommand` validates and transitions it. The engine is deterministic except server-generated shuffles. State includes phase, active target, question index, outcomes, scores, timer, playback position, revealed tiles, draw history and bounded undo.

The database adapter wraps transitions in a serializable transaction. A command UUID can be safely retried. The expected state version prevents two concurrent host actions from silently overwriting each other. Score changes and command history commit together.

Timers use `deadline = serverTime + remainingMilliseconds`. Pause stores time left. Browser countdowns render against server time rather than issuing independent gameplay decisions. Expiration is persisted by the server and can wait for the host, pause the game or reveal the answer according to configuration. It never awards points automatically. Restarting the process pauses all active sessions using the last persisted duration rather than letting an absent host lose time.

Family Feud tracks ranked tile reveals, a round bank, multiplier, strike limit, play/pass, active team, steal outcome and a one-time round award. Reveal-all deliberately adds no points. Undo can reverse scoring and accidental reveals. Restarting a scored round is rejected until scoring is undone.

Other games share manual correct/incorrect validation, per-question outcomes, scoring, clues and reveal actions. Song mode controls title/artist reveal; singing mode supplies audience instructions and keeps the title private. Flip cards reject completed cards and require selecting a card before scoring. Henyo intentionally shows its word to the audience during gameplay, with a standby screen for setup.

Per-game schemas and rules live under `packages/shared/src/games/<id>`. Audience components live under `apps/web/src/games/<id>`. Common host controls share the same command service. The public serializer is an allowlist and is tested for answer, filename and alternate-answer leaks.

# Database design

The checked-in Prisma schema is the source of truth. The initial SQL migration creates normalized PostgreSQL tables with UUID identifiers, relationships, indexes and uniqueness constraints.

- `Player`, `Department`: permanent participants; archival preserves history.
- `Team`, `TeamMember`: reusable team templates.
- `Event`, `EventPlayer`, `EventGame`: event membership, event-specific exclusions and ordered lineups with event-point configuration.
- `Game`: registry identifier and validated default configuration.
- `Category`, `Question`, `Answer`: question prompts, ordered answers, alternatives, per-question points and timer overrides.
- `QuestionPack`, `QuestionPackItem`: reusable, ordered many-to-many packs.
- `MediaAsset`, `QuestionMedia`: local file references, checksums, playback settings and question/reveal roles. Files are not stored as database binary values.
- `GameSession`, `SessionPlayer`: persisted configuration, state version, participants and exclusions.
- `SessionCommand`: globally unique command UUID prevents a retry from applying twice.
- `ScoreTransaction`: one entry per scoring command, committed with session state.
- `SystemSetting`, `ActivityLog`: application preferences and future system auditing.

Validated JSONB session state contains immutable question/answer/media snapshots, team/member/name snapshots, scoring rules, timer state, card outcomes, draw history and a bounded undo stack. Master-record edits do not rewrite these snapshots. Media referenced in questions or saved sessions cannot be deleted through the API. Session deletion is not exposed to the host UI.

The current implementation stores round outcomes and results inside the session snapshot rather than separate Round/Result tables. Event points are snapshotted per session; the leaderboard can compare unlike games using those configured event points. Picker sessions have a separate purpose flag and do not inflate gameplay reports.

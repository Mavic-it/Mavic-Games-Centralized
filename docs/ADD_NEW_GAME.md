# Add a game

1. Add a unique ID to `gameIds` and library information to the shared registry.
2. Create `packages/shared/src/games/<id>/index.ts` with validated configuration, mode list, rules and scoring definition. Register it in `gameModules` and add a module schema test.
3. Reuse common timer, validation, target, scoring and media commands. For a new mechanic, add a narrow validated command and a pure transition in the engine; do not implement authoritative logic in the browser.
4. Create `apps/web/src/games/<id>/index.tsx` with its audience component, and register it in `projectionRegistry`. Reuse `MysteryStage` for media guessing games. Add relevant private host controls if the mechanic needs them.
5. Extend the explicit public serializer only with audience-safe fields. Test that private answers/alternatives/configuration/metadata remain absent until reveal.
6. Seed the registered game/settings and editable example questions. Include no copyrighted media without permission.
7. Add a complete host/projection E2E flow, refresh recovery and duplicate-action checks, then run all project checks.

The UI configures registered mechanics; it does not claim to create arbitrary new game mechanics. Database migrations are needed only when a mechanic requires new relational data, not just additional validated snapshot state.

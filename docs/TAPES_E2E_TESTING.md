# Digital Tapes E2E Test Suite (`theEngine`)

End-to-end Playwright test suite covering Solo and 4-Player Anonymous Co-op play on `/tapes/tape-01` (GitLab [#200](https://gitlab.com/theengine-public/interesting-octopus/-/work_items/200) & [#201](https://gitlab.com/theengine-public/interesting-octopus/-/work_items/201)).

## Architecture (Zero Production Firebase / Zero Gemini Cost)
- **`scripts/tapes-e2e-server.cjs`** serves the built `public/` bundle and mounts the **real** `functions/src/tapeOrchestrator.js` + `theEngine` deterministic `1:100sd` / `1:10sd` bundle (`functions/generated/tapeEngineBundle.cjs`) backed by an in-memory Firestore store and live Server-Sent Events (`/api/tape/stream/:sessionId`) for multi-context Co-op synchronization.
- Every simulated player runs in its own isolated Playwright `BrowserContext` (separate `localStorage`, `sessionStorage`, cookies, and anonymous token) so anonymous sessions never collide.
- `GET /__e2e__/metrics` tracks total `/api/tape/*` function invocations and unique anonymous auth creations to catch accidental polling loops.

## Running Locally
```bash
# 1. Build portal + theEngine + mcp-combat bundle (once after code changes)
npm run build:all

# 2. Run the 7-scenario Digital Tapes E2E suite
npm run test:e2e:tapes
```

## Covered Scenarios (`e2e/tapes-coop.spec.js`)
1. Anonymous Solo Mode (Act I free, no login, `1:100sd` resolution, O₂ decrement, `MathAudit`).
2. Co-op Host creation & 4-letter ship code generation.
3. Full 4-player Co-op join across 4 isolated `BrowserContext`s + real-time turn propagation.
4. 4-player capacity cap (5th player blocked with disabled UI slots & `409` backend rejection).
5. Invalid / non-existent 4-letter code (`ZZZZ`) clean error handling.
6. Guest mid-session reload / reconnect resilience without duplicating slots or spawning stray sessions.
7. Side B / Poly Solar Uplink gate protection (`403` for anonymous unlock) & Function-call hygiene assertions.

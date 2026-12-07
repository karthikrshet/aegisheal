# Progress tracker

_Last updated: 2026-11-11 · Status: **feature complete, verified**_

Overall completion: **100 % of synopsis scope** + extra features. Legend: ✅ done & verified · 🟡 done, not verifiable here · 🔜 future idea

## Synopsis objectives

| Objective | Status | Evidence |
|---|---|---|
| Continuously monitor application health | ✅ | `monitoring/monitor.js`, live dashboard charts |
| Automatically detect common failures | ✅ | 7 rules, `tests/rules.test.js` |
| Analyse errors and logs with an AI agent | ✅ | local engine + optional Claude, `tests/analyzer.test.js` |
| Identify the possible cause | ✅ | root cause, confidence, evidence on every incident |
| Perform suitable recovery automatically | ✅ | 6 actions, e2e tests with real processes |
| Verify the success of recovery | ✅ | `verification/verifier.js`, probes shown in UI |
| Reduce manual troubleshooting & downtime | ✅ | MTTR 2–4 s in demo; reports page |
| Maintain incident history | ✅ | incident store, timeline, CSV export |

## Milestones

| # | Milestone | Status |
|---|---|---|
| M1 | Repo scaffold, plan, conventions | ✅ |
| M2 | Core libs: config, logger, JSON store, auth | ✅ |
| M3 | Managed services + supervisor (DevOps layer) | ✅ |
| M4 | Monitoring + detection | ✅ |
| M5 | AI agent: analysis, decision, guardrails, learning | ✅ |
| M6 | Recovery executor, verification, incidents, audit | ✅ |
| M7 | REST API, SSE, security hardening | ✅ |
| M8 | React dashboard (white & blue, react-icons) | ✅ |
| M9 | Tests: 110 server + 33 client | ✅ |
| M10 | Docs, setup script, Docker, CI | ✅ (Docker/CI 🟡 — files written, not executed on this machine) |
| M11 | Cinematic demo video (1080p, neural narrator, original score) | ✅ `docs/media/aegisheal-demo.mp4` (linked in README), generator in `tools/demo-video` |

## Verification log

| Date | Check | Result |
|---|---|---|
| 2026-11-11 | `npm test` | 143 / 143 passing |
| 2026-11-11 | `npm run lint` | server 81 files OK, client 88 files resolve |
| 2026-11-11 | Manual: every chaos fault | all auto-recovered (crash 2.4 s, rollback 2.5 s, leak 3.1 s, CPU 3.2 s, dependency 2.0 s, jobs 5.1 s, latency 2.7 s) |
| 2026-11-11 | Manual: guided demo (3 at once) | 3 different diagnoses + actions, all resolved < 3.2 s |
| 2026-11-11 | Manual: supervised approval in UI | proposal → approve → verified, toast + badge |
| 2026-11-11 | Production build on one port | SPA + API served, strict CSP, Secure cookie |

## Bugs found & fixed during verification

1. Leaked memory was not released quickly → repeated GC after cache clear.
2. False "error spike" after reconnect → reset error window + require sustained rate.
3. Stale pre-recovery samples re-opened incidents → detection baseline.
4. A global `PORT` variable hijacked the API port → dedicated `API_PORT`.
5. Sessions lost on every dev restart → persisted dev secret + `npm run setup`.
6. Report days bucketed in UTC → viewer timezone offset.
7. `upgrade-insecure-requests` would break plain-HTTP LAN deployments → only with HTTPS.
8. Lockout revealed which e-mails exist (real accounts said "locked", unknown ones never did) → unknown e-mails lock the same way, in a bounded in-memory table.
9. Report totals counted incidents from the day before the trend's first bucket → the window starts at the viewer's local midnight.
10. Incident `from`/`to` filters compared ISO strings, so `…12:00:00Z` excluded `…12:00:00.500Z` → compare parsed instants.
11. Session cookie always lived 24 h whatever `JWT_EXPIRES_IN` said → cookie expires with the token.
12. A disabled admin could not be demoted or deleted while one other admin was active ("last administrator") → only active admins count.
13. One invalid saved setting reset all settings to defaults on start-up (e.g. observe mode back to autonomous) → restore per section, drop unknown action ids.
14. A live events stream kept sending to users who were disabled, demoted or changed password → the stream re-checks the session and closes.

## Future ideas

- 🔜 Plug-in adapters to monitor external apps (Docker containers, Kubernetes pods, systemd units).
- 🔜 E-mail / Slack notifications on escalation.
- 🔜 SQLite / PostgreSQL storage adapter for multi-instance deployments.
- 🔜 Anomaly detection with statistical baselines instead of fixed thresholds.

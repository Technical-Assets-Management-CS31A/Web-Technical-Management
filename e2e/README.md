# End-to-end tests (Playwright)

These drive the real web app in Chromium against a real backend.

## First run

```sh
pnpm install
pnpm exec playwright install chromium
```

## Running

```sh
E2E_EMAIL=admin@example.com E2E_PASSWORD='…' pnpm test:e2e        # read-only specs
E2E_ALLOW_WRITES=1 E2E_EMAIL=… E2E_PASSWORD=… pnpm test:e2e        # also the specs that create records
pnpm test:e2e:ui                                                     # Playwright's UI mode, to watch or debug
```

| Variable | Meaning |
|---|---|
| `E2E_EMAIL`, `E2E_PASSWORD` | An ADMIN account. Required. |
| `E2E_ALLOW_WRITES=1` | Also runs the write flows in the table below. Some records they create cannot be deleted, so use a local or seeded backend, never production. |
| `E2E_BASE_URL` | Test an app that is already running (e.g. a preview deploy). Without it, `pnpm dev` is started on port 5173. |

The backend is whatever `VITE_API_BASE_URL` in `.env` points at.

## What is covered

Use an **ADMIN** account: some flows (restoring rooms, deleting accounts, data retention) are admin only.

| Spec | Read only (always runs) | Writes (`E2E_ALLOW_WRITES=1`) |
|---|---|---|
| `login.spec.ts` | validation, wrong password, signed-out redirect | — |
| `navigation.spec.ts` | all 15 sidebar pages open, no crash, no 5xx | — |
| `dashboard.spec.ts` | board, rooms, charts; sidebar links | — |
| `assets.spec.ts` | list, search, filters, asset detail | register a fixed asset, edit, photo upload/remove, delete, restore; category add/toggle/remove |
| `loans.spec.ts` | status tabs, search, loan detail; manual-loan form validation (nothing sent) | — |
| `operations.spec.ts` | anomalies views, violations tabs, counter station, kiosk display, webcam page | — |
| `events.spec.ts` | — | create, edit, close an event |
| `audits.spec.ts` | room rosters | start an audit, scan, complete |
| `people.spec.ts` | accounts / students / sections tabs | account create, deactivate, password reset, delete, restore; section create + edit; student add, edit, delete, restore |
| `rooms.spec.ts` | list, filters | room + room station create, one-time key, rotate key, delete, restore |
| `auth-cards.spec.ts` | list, search | register, lost/found, replace, revoke |
| `admin.spec.ts` | reports, activity logs, notifications (opening does not mark read), settings tabs, data retention (armed then cancelled, never run) | — |

Write specs clean up after themselves where the app allows (accounts, students, assets and rooms end soft-deleted). Events, sections, audits and cards cannot be deleted, so they stay; every record is named `E2E …` so it is easy to spot.

Deliberately **not** automated: anomaly acknowledge/resolve, penalty clearing, voiding or returning loans, recording a real manual loan, fingerprint enrollment and the actual data-retention purge. They act on real incidents, students or hardware.

`auth.setup.ts` signs in once and saves the session to `e2e/.auth/` (git-ignored) for the other specs.
On failure, a trace and screenshot are kept in `test-results/`; open a trace with `pnpm exec playwright show-trace <file>`.

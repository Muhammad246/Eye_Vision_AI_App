# Eye Vision Phase 3 defensive review

**Release decision: hold.** This is a local code and configuration review with
offline regression tests. It does not establish public deployment safety, clinical
or agronomic accuracy, a breach, or an absence of dependency vulnerabilities.

## Evidence and disposition

Initial verification found FastAPI, React, SQLite and the existing Gemini
Interactions integration in place. Nine backend tests and the local browser
suite passed before edits. Existing Argon2id, local RS256, refresh rotation,
bearer-protected images, owner-filtered history/KPIs, legacy exclusion, typed AI
responses and responsive auth UI were retained. No deployment configuration or
local advisory report was found. No confirmed critical issue was identified.

| Priority | Component and observed evidence | Impact | Remediation and release condition |
|---|---|---|---|
| High | Analysis routes accepted arbitrary batch counts and had no SQLite usage ledger, global budget or active-job cap. SDK retry options were unset | Repeated submissions can multiply cost and resource use | Added UTC atomic reservations, separate attempt counts, single-process limits, timeouts, duplicate cooldown and disabled retries/continuation. Code tested offline. Block release until provider-side limits and a single worker are verified |
| High | Upload handler read the whole file before enforcing size and processed batch entries before validating later ones. Small images could pass unchanged, and MIME was not compared with decoded format | Excess processing, partial charges for invalid input and unnecessary metadata transmission | Added fixed length checks, pre-auth, file and aggregate checks, signature/format checks, full decode, pixel/edge limits, orientation correction and fresh encoding of the whole batch before submission. Block release until proxy body, buffering and connection limits are verified |
| High | Startup previously accepted developer origins by default without requiring production paths, HTTPS or trusted Host settings | A superficially successful start could use unintended local storage or insecure transport | Fail closed on missing production settings. Explicit allowlists, host middleware, HTTPS checks and secure cookies. Synthetic configuration passed. Real TLS, proxy and disk permissions remain release gates |
| Medium | Files saved before the provider call were left in uploads on failure | Unnecessary private retention and disk usage | Added private staging and cleanup on normal failures, cancellation and persistence errors. Crash reconciliation and disk monitoring are operational requirements |
| Medium | Authentication throttling previously used only a short IP window and lacked per-account throttling and password-work limits | Repeated attempts and memory pressure | Added account and IP limits and a two-slot hash gate. Process-local counters reset and can evict entries. Confirm edge rates before public use |
| Medium | No readiness probe, tested snapshot procedure, explicit lock response or request summaries | Storage incidents could be hard to detect or recover from | Added health endpoints, busy timeout, optional WAL, sanitized failures, structured summaries and snapshot utility. Temporary WAL restore passed. Production restore drill remains required |
| Medium | The upload interface did not clearly explain external processing and the report lacked consistent safety context | Users could submit personal content or over-rely on generated findings | Added notices before submission and on reports. Owner privacy and retention decisions still block launch |
| Low | Missing root ignore rules, version-control metadata unavailable | Accidental inclusion of local artifacts in a future repository | Added ignore rules. Inspect actual tracked files/history before publishing. No tracked secret exposure was established |

## Authentication and isolation

The registration response still distinguishes a duplicate (409) from success
(201). Generic login failures and a dummy Argon2id verification reduce credential
disclosure. Registration enumeration remains a tradeoff for owner review.
Accounts use normalized email and database uniqueness. JWT verification requires
RS256, signature, time, audience, issuer, purpose, active subject and matching
unexpired session. Access is denied on subsequent requests after logout with the
current cookie. Requests already executing can finish. Refresh cookies are host-only,
HttpOnly, SameSite Strict, path /auth, Secure in production. Rotation uses one
conditional SQLite update. Old cookies fail, without revoking the current family.
POST auth routes require a custom header and check any supplied Origin.
The browser uses in-memory access state, shared refresh promises, Web Locks where
available and cross-tab change notification. Browsers without Web Locks lack
cross-tab serialization. Session restoration can require another login on conflict.

Two synthetic users accessed their own records and images. Cross-owner IDs and
image paths returned 404 both ways. Spoofed user_id did not reassign ownership.
History, search, batch results, total, severity, average confidence and healthy
counts were independently verified. Anonymous private requests returned 401.
No batch-by-ID, edit, delete or export API exists. Mutation attempts returned
405. The database rejects reassignment. Synthetic legacy rows remained hidden.
No real ownership changes were made.

## Privacy and residual risks

- SQLite stores names, normalized emails, salted password hashes, status and
  timestamps, refresh digests, sanitized display filenames, owner and batch IDs,
  findings, confidence, recommendations and validated result JSON. Daily counters
  include account IDs. Normalized image hashes support short duplicate detection.
- Multipart originals can spool to OS temp storage during the request. App copies
  are re-encoded with orientation applied and metadata stripped, downscaled to a
  2048-pixel longest side when necessary. Private staging resides under UPLOADS_DIR.
  Normal exits clean it up. A hard crash or failed filesystem operation may leave
  staging or orphan files. With workers stopped, reconcile generated filenames
  against database references before any approved cleanup. Existing images are
  untouched and may contain original metadata.
- Gemini receives the prompt, normalized image bytes as base64, MIME type, model
  and structured output settings. The application requests store=false. Provider
  behavior and retention were not checked. No account fields or filenames are
  intentionally sent. Visible personal details in a photo can still be transmitted.
- Successful reports and images and daily aggregates have no automatic expiry.
  Expired duplicate rows are pruned on subsequent reservations. Expired sessions
  are purged during login. There is no user deletion operation. Decide retention,
  access, deletion, backup expiry, log lifetime, consent, provider terms and
  external font requests before launch. No compliance guarantee is implied.
- AI safeguards validate structure and ranges, not truth or treatment suitability.
  Explicit abstention returns 422. Unsupported or contradictory results fail.
  No independent classifier verifies whether a submitted photo contains a plant.
- Successful batch items commit individually. A later failure can leave a partial
  batch in history. A disconnect may not cancel processing. Deadlines cannot
  preempt native code or guarantee cancellation at the provider. Exact set
  deduplication does not suppress different sets or repeated entries within a batch.

## Verification

- Baseline 9/9 backend tests. Final 21/21 via
  `python -m unittest discover -s tests`. Intermediate failures included a
  missing asynchronous mock close and an overly broad placeholder check.
  Both were corrected and rerun. Coverage includes auth and ownership, invalid
  images, MIME mismatch, dimension/size and batch limits, JPEG metadata removal,
  malformed model responses, simulated provider failures, timeouts, duplicate
  suppression, quota rollback and contention, attempt bounds, lock response,
  foreign keys, WAL backup and isolated restoration. The atomic test allowed
  exactly one of four competing reservations for one remaining unit.
- Separate fresh-process production-mode smoke test with synthetic settings,
  temporary WAL storage and TestClient HTTPS passed startup/shutdown, health,
  docs disabled, HTTP rejection and private 401. Actual TLS was not exercised.
- One final production-mode Vite build and Edge browser suite passed via
  `python tests/browser_offline.py` using installed Playwright through NODE_PATH.
  The test uses local endpoints, removes font links in the temporary build,
  blocks external page requests, stubs quota responses and disables AI.
  Checked 20 viewport sizes, authentication, restoration, switching, expiry,
  duplicate submit, batch overflow and 429 messaging. Expected unauthorized
  and limit responses were excluded from console error assertions.
- Exact configured backend key values were absent in the scanned frontend sources,
  existing dist and isolated test build. Local source matching is limited and
  cannot rule out other historical credentials. The workspace lacks .git.
- Local pip check passed. 63 pinned requirements matched installed versions.
  Frontend package-lock.json exists and npm ls --depth=0 --offline succeeded.
  Installed versions include google-genai 3.6.1, Pillow 13.0.0, FastAPI 0.165.0,
  React 19.3.1 and Vite 6.4.6. Review CLI/cloud and telemetry packages in the
  frozen Python environment for necessity in a clean release environment.
  No dependency upgrades or removals performed. No external advisory lookup.
- With separate approval for sending package/version metadata, run
  `pip-audit --no-deps --disable-pip -r requirements.txt` from the project root
  and `npm audit --package-lock-only` from frontend. Resolve actionable findings
  before release. Do not send project source, .env files or database contents.

See [deployment and recovery](DEPLOYMENT.md) for the operating checklist.

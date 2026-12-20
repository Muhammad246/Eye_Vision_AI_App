# Eye Vision deployment and recovery

## Railway Free single service

Use this section instead of the split frontend and loopback proxy instructions
below. Use a private source-only GitHub repository. Never upload the workspace
as a zip. Keep one replica and the repository root as the service root.
Railpack installs requirements.txt. railpack.json selects Python and Node.
railway.toml builds the locked frontend with the same origin and starts
`python -m app.railway`. Leave dashboard build and start overrides empty.

1. Create an empty Railway project on Free, then add an empty service.
   Attach one new empty persistent volume at /data. Never seed it from local files.
2. Generate a public HTTPS domain under Settings > Networking. Use the HTTP
   proxy only. Do not enable TCP proxying or attach untrusted private services.
3. Enter these variables under Variables. Replace HOST with the generated
   hostname without scheme or slash. Use a dedicated free-tier Gemini project
   with billing disabled and a stable new RSA private PEM of at least 2048 bits.
   Paste the PEM using the multiline variable editor. Never commit either key.

```dotenv
EYE_ENV=production
EYE_DOCS=0
GEMINI_API_KEY=<free-tier-key>
GEMINI_MODEL=gemini-3.5-flash-lite
EYE_JWT_PRIVATE_KEY=<private-PEM>
CORS_ORIGINS=https://HOST
ALLOWED_HOSTS=HOST,healthcheck.railway.app
DATABASE_PATH=/data/eye_vision.db
UPLOADS_DIR=/data/uploads
DAILY_IMAGES=5
DAILY_PROVIDER_CALLS=20
BATCH_SIZE=3
BATCH_MB=15
IMAGE_MB=5
IMAGE_PIXELS=12000000
IMAGE_EDGE=10000
USER_ANALYSES=1
GLOBAL_ANALYSES=1
HASH_SLOTS=1
STORAGE_MB=400
PROVIDER_SECONDS=60
BATCH_SECONDS=300
LOG_LEVEL=info
```

4. Leave PORT and RAILWAY_VOLUME_MOUNT_PATH to Railway. Do not set a Vite URL.
   Secure, HttpOnly, SameSite=Strict cookies are automatic. Access logging is
   disabled. Keep the upload limits aligned with frontend/src/utils/formatters.js.
5. After authorization, connect the private GitHub repository under Settings >
   Source and deploy. Verify /health/ready, /health/live, /login and refresh
   on /history. Confirm a test login survives a restart. Check disk and memory
   in Metrics. Leave sleeping enabled. No uptime pings or automatic upgrades.

Startup checks the mount before importing the application and running transactional
SQLite initialization. Normalized images persist. New analyses stop with 507
before the 400 MiB threshold, with additional staging and database headroom.
This does not cap account data. Monitor volume usage and pause writes if needed.
Do not erase records to free space. Use a separate protected destination for
backups. Follow the recovery procedure below with traffic stopped.
Before opening public access, confirm free provider eligibility, retention and
consent for Gemini processing, external fonts and private image storage.

## Alternative split hosting

No deployment has been performed. Use a single backend process on one persistent
host. Use Python 3.11+ with SQLite 3.35+ and the pinned dependencies. The tested
frontend runtime was Node 22.17.0. Review the dependency audit and owner decisions
in [the audit](SECURITY_AUDIT.md) before any release.

## Configuration

See [app/.env.example](../app/.env.example) for the development template.
For production inject the following into the process environment **before import**.
Explicit production mode skips dotenv. Never copy a developer .env into a release.

| Name | Production requirement |
|---|---|
| EYE_ENV | production. Never run run_local.py in production |
| EYE_JWT_PRIVATE_KEY | Dedicated RSA private PEM, 2048 bits minimum, protected secret injection. Literal backslash-n separators also work |
| GEMINI_API_KEY, GEMINI_MODEL | Restricted backend-only credential and existing approved model. No availability check at startup |
| CORS_ORIGINS | Comma-separated exact HTTPS web origins, no trailing slash |
| ALLOWED_HOSTS | Comma-separated API hostnames without ports. Use the API hostname for health probes |
| DATABASE_PATH | Absolute persistent local SQLite filename outside the web root |
| UPLOADS_DIR | Absolute persistent private directory outside the web root and separate from the database directory |
| VITE_API_BASE_URL | Build-time HTTPS API origin on the same site as the web app. This is public |

Set EYE_DOCS=0 (production default). Development defaults to 1. Explicit 1 enables
public OpenAPI, Swagger UI and ReDoc. Restrict these at the proxy if enabled.
Documentation pages use CDN scripts. Leave debug and reload off.

Use a dedicated low-privilege account, private directories with owner-only ACLs,
protected OS temporary storage and adequate memory for image decoding and Argon2.
Allow writes to the SQLite parent for journals. Avoid network drives, cloud-sync
folders including OneDrive and ephemeral disks. SQLITE_BUSY_MS defaults to 3000.
SQLITE_WAL=1 is optional on compatible local filesystems. Use the default rollback
journal otherwise. Never use independent SQLite copies behind multiple replicas.
Reconsider PostgreSQL only if sustained write contention or multiple hosts require it.

## Limits and behavior

All numeric settings take positive integers. Match frontend copy and validation
to any changes in upload limits. The frontend uses the defaults and a 330-second
analysis timeout. Adjust it and proxy timeouts for longer batch deadlines.

| Settings | Default and behavior |
|---|---|
| IMAGE_MB, IMAGE_PIXELS, IMAGE_EDGE | 15 MiB per file, 25 million pixels, 10000 pixels per edge |
| BATCH_SIZE, BATCH_MB | 5 files, 50 MiB combined |
| DAILY_IMAGES, DAILY_PROVIDER_CALLS | 20 per owner, 200 service-wide per UTC day |
| USER_ANALYSES, GLOBAL_ANALYSES | 1 active processing job per owner, 3 total. Batches run serially |
| PROVIDER_SECONDS, BATCH_SECONDS | 60 per image, 300 per job after upload, including preprocessing |
| ACCESS_SECONDS, SESSION_DAYS | 600 seconds and 7 days absolute |
| LOGIN_LIMIT | 5 consecutive account attempts per 15 minutes, reset on success. IP allows twice this number including successes |
| REGISTER_LIMIT | 5 registrations per IP per hour including failures |
| REFRESH_LIMIT | 30 per minute per IP for each of refresh and logout |
| SUBMIT_LIMIT | 30 parsed analysis requests per owner per minute shared by both routes |

Rate windows and processing slots reset on restart. The bounded rate map evicts old
entries. Edge limits are required as well. SQLite retains usage and duplicate
reservations across restarts. The entire batch is charged against both daily
limits after validation, before any provider call. A failed or interrupted job
can consume capacity even for unstarted images. The attempts counter advances
before each provider invocation, including local client or transport failures.
There are zero automatic retries and no automatic continuation. This conservative
policy cannot guarantee a monetary spending limit. Configure provider billing
alerts and service limits separately. Duplicate normalized sets, irrespective
of order, are suppressed per owner during processing and for 60 seconds afterward.
After a crash suppression can last the configured deadline plus 60 seconds.
Different sets or repeated images inside one batch are charged per image.

## Build and run after release approval

From frontend with locked dependencies installed, replace the example origin
with the real API origin before building. Rebuild whenever the origin changes.
Outside localhost and 127.0.0.1 the client blocks requests on HTTP pages or
to an HTTP or localhost API. Never publish the local browser test build.

```powershell
$env:VITE_API_BASE_URL = "https://api.example.org"
npm.cmd run build
```

Serve only frontend/dist with SPA fallback to index.html. Do not serve the project
root, uploads, backups or dotfiles. From the backend project root with an activated
environment and an HTTPS proxy on loopback:

```text
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1 --proxy-headers --forwarded-allow-ips=127.0.0.1 --no-access-log --timeout-graceful-shutdown 330
```

Use the actual trusted proxy IP if different. Firewall the backend. The proxy must
overwrite forwarded headers, preserve the approved Host, supply HTTPS scheme and
verified client address, terminate TLS and redirect HTTP before forwarding.
Do not trust arbitrary forwarded IPs. Require a fixed Content-Length upstream,
buffer chunked uploads at the edge with bounded disk space and reject conflicting
lengths. Cap requests at 15 MiB + 64 KiB for single, 50 MiB + 64 KiB for batch,
16 KiB for auth. Limit concurrent body streams, multipart fields, header sizes,
slow uploads and per-IP bursts before requests enter Python. Match read and drain
timeouts to the batch deadline plus overhead. Never cache private responses.

Apply HSTS only on the HTTPS origin, Referrer-Policy no-referrer,
X-Content-Type-Options nosniff and frame denial. For the static frontend start
with CSP Report-Only, substitute the actual API origin and review before enforcement:

```text
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' blob: data:; connect-src 'self' https://api.example.org; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'
```

Existing Google Fonts links require owner review. Inline styles support React
progress indicators. Keep static asset delivery separate from the API policy.
Rotate stdout logs with finite size and retention. Do not collect request bodies,
headers, raw query strings or provider debug traces. Request summaries contain a
generated ID, UTC time, route template, status, duration, provider timings and a
rate-limit flag. They measure response creation rather than file transfer time.

## Backup and recovery

1. Before upgrade, stop admissions and drain work. Keep the prior release,
   matching environment, and protected backup of signing material separately.
2. Run the SQLite online backup API through the utility on the same host.
   Use a new absolute destination on protected storage. It refuses existing files,
   verifies SQLite integrity and foreign keys and includes committed WAL data.
3. While writes are paused, snapshot private images with their relative names and
   ACLs. Exclude staging files after checking that no jobs remain. Protect and
   encrypt the backup pair, record timestamps and test readability. Never copy
   just the live main database file.
4. For recovery restore into a fresh directory. Keep the original untouched.
   Restore the corresponding private image snapshot to a new location.

```text
python snapshot.py /private/db/eye.db /protected/backup/eye-001.db
python snapshot.py /protected/backup/eye-001.db /recovery/db/restored.db
```

5. Verify counts, ownership, image references and health in isolation. Snapshot
   recovery can revive old sessions and roll back quota state. Before reopening,
   invalidate restored sessions under an approved recovery plan and reconcile
   provider usage or keep analysis offline until the next UTC day. Signing-key
   rotation alone does not revoke refresh sessions.
6. For rollback keep traffic paused. Switch the release, database and image paths
   together to the last verified compatible version. Never roll back to a public
   uploads build. Reconcile newer writes before switching and preserve both copies.

## Release verification

- [ ] Resolve owner decisions, dependency review and provider budget. Verify restore.
- [ ] Confirm single process, stable secrets, private disks, free space and TLS.
- [ ] GET /health/live checks the process. GET /health/ready checks local tables
      and directory permissions. Expect 200, or 503 for unavailable storage.
      Neither verifies provider readiness, disk capacity or end-to-end writes.
- [ ] Confirm docs off, rejected untrusted hosts/origins, no direct backend access,
      expected cookie flags, no public uploads, proxy size enforcement and redacted logs.
- [ ] Repeat two-account isolation, browser and mock quota checks before release.
- [ ] Obtain approval before any real provider request or deployment.

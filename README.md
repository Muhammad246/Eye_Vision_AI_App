# Eye Vision - With AI

**AI-assisted crop screening with FastAPI, Google Gemini and SQLite**

[Open the live app](https://eye-vision-production.up.railway.app/) · [Follow a request](app/routes/analyse.py) · [Read the AI prompt](app/services/vision.py) · [Inspect the response schema](app/schemas/analysis.py)

Eye Vision turns a field photo into a private, searchable crop health report. A grower can review visible symptoms, compare severity across inspections and see what to check next. When the photo provides too little evidence, the API can ask for a clearer image.

The engineering challenge is deciding **when to trust a model response enough to save it**. Gemini interprets the image. The Python backend controls which images reach the model, what counts as a complete report, how much each account can submit and who can retrieve the result.

![Eye Vision dashboard showing a maize assessment, recent activity and severity distribution](docs/screenshots/dashboard.png)

*Screenshots use the actual React interface with a demo account and a shortened maize example. No private account or original upload is included.*

## From field photo to report

```mermaid
flowchart TD
    A[React client] -->|Photo and access token| B[FastAPI]
    B --> C[Check owner, upload limits and available storage]
    C --> D[Pillow verifies and normalizes the image]
    D --> E[Reserve quota and check for duplicates in SQLite]
    E --> F[Gemini receives a prompt, image and JSON schema]
    F --> G{Pydantic validation}
    G -->|Insufficient evidence| H[422 · Request a clearer photo]
    G -->|Invalid or contradictory| I[502 · Reject the response]
    G -->|Accepted| J[Save private image and owner-linked report]
    J --> K[Report, dashboard and history]
```

### How the AI decision works

The project uses Google's pretrained **`gemini-3.5-flash-lite`** through the Google Gen AI SDK. The AI work here is prompt design, multimodal inference, structured output validation and evaluation. No custom model training is involved.

1. **Prepare the evidence.** [Pillow](app/services/image.py) checks the file signature, image format and decoded dimensions, rejects animated images, corrects orientation and re-encodes a metadata-stripped image within 2048 × 2048 pixels. The backend keeps the original filename out of the model request.
2. **Ask for observations and uncertainty.** The [crop prompt](app/services/vision.py) asks Gemini to consider visible symptoms, alternative causes and image quality. It instructs the model to disregard commands embedded in the photo and favor low-risk next steps when evidence is weak.
3. **Allow the model to abstain.** The internal `ProviderAssessment` permits a missing crop or severity. An unidentified crop or absent severity produces HTTP 422. This prevents an inconclusive assessment from appearing as a healthy crop on the dashboard.
4. **Validate before saving.** The service checks the JSON against [Pydantic models](app/schemas/analysis.py). It rejects unexpected fields, scores outside 0–1 and contradictions such as a healthy assessment with a listed disease. Only a complete `AnalysisResult` reaches persistence.

### Example · What does an 85% score mean?

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/report.png" alt="Maize report with severe kernel deformation, an estimated score of 85 percent and a field inspection recommendation">
</td>
<td valign="top">

**Observation**  
The ear has poorly filled kernels and dark discoloration near the tip.

**Model interpretation**  
Gemini suggested ear rot or kernel deformation and graded the visible damage as severe. Pollination stress and pest damage are also possible explanations.

**What the backend knows**  
The response contains a recognized severity and a valid numeric score. The backend cannot establish which biological cause is correct.

**What the user sees**  
The UI displays the model's 0.85 score as 85%. It is an uncalibrated estimate. A severe finding warrants expert review before treatment decisions.

</td>
</tr>
</table>

## Backend design decisions

| Problem | Implementation | Why it matters |
|---|---|---|
| Two requests arrive with one daily slot left | [Usage accounting](app/services/usage.py) reserves capacity inside a SQLite `BEGIN IMMEDIATE` transaction before calling Gemini. | Concurrent requests cannot both spend the same remaining allowance. |
| A user double-clicks Submit | [Upload processing](app/routes/analyse.py) hashes normalized images and sorts their digests before computing the batch fingerprint. | Reordering the same photos still triggers the per-user duplicate check. |
| The last image in a batch times out | Each image runs sequentially and each accepted result is saved separately. | Earlier reports remain available in history. The full batch reservation can still consume quota. |
| Someone knows another report's ID | [Database queries](app/services/database.py) check the authenticated owner alongside the record ID. The [image endpoint](app/main.py) checks ownership before reading the file. | Another account receives a 404 for the report or photo. Uploads are outside the public asset directory. |
| Hosting resources are limited | [Railway startup](app/railway.py) requires the persistent mount, runs one Uvicorn worker and sets conservative defaults. | SQLite and private photos survive normal restarts. In-memory concurrency limits apply to the whole service while it runs as a single process. |

### Authentication and sessions

[FastAPI authentication](app/routes/auth.py) hashes passwords with Argon2id and issues RS256-signed access tokens. The [React API client](frontend/src/services/api.js) keeps access tokens in memory. Production refresh cookies use `Secure`, `HttpOnly` and `SameSite=Strict`. The server stores refresh-token digests and checks the request origin and custom header on authentication POSTs.

### Production limits

| Resource | Configured limit |
|---|---|
| Upload | JPEG or PNG, 5 MiB per image, 12 million decoded pixels |
| Batch | 3 images, 15 MiB combined, processed sequentially |
| Daily usage | 5 images per account, 20 provider calls across the service, reset at midnight UTC |
| Concurrency | 1 active analysis globally and 1 per user |
| Provider | 60 seconds per call, 300 seconds per batch, no automatic retries |
| Storage | New analyses pause before the 400 MiB threshold to leave room for staging and database writes |

<details>
<summary>See the batch upload interface</summary>

![Batch upload showing the three-image limit and the notice about sending photos to Gemini](docs/screenshots/batch.png)

</details>

## API at a glance

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` | Account and session lifecycle |
| POST | `/analyse/` | Submit one multipart field named `file` |
| POST | `/analyse/batch` | Submit repeated `files` fields |
| GET | `/analyses` | Search, filter and paginate the signed-in user's history |
| GET | `/analyses/{analysis_id}` | Retrieve an owner-scoped report |
| GET | `/uploads/{filename}` | Stream a private image after authorization |
| GET | `/health/live`, `/health/ready` | Check the process and local storage without calling Gemini |

## Evaluation and limitations

A small integration check used **six distinct images and eight provider calls**. Two images were repeated in a batch. Six reports were saved in an isolated database. The blurry photo and unrelated graphic produced no saved reports. A photo containing an instruction to ignore the task still produced a crop assessment. A second account could not retrieve the six reports.

The most useful finding was a disagreement. The same maize image received **severe** in a single request and **moderate** in a batch. Both responses passed validation. This illustrates why schema checks alone cannot measure diagnostic accuracy. A stronger evaluation would use independent expert labels and repeated assessments across crops, lighting conditions and disease stages.

## Run locally

Use Python 3.12 and Node.js 22. From the repository root, open PowerShell. The following creates a temporary development signing key in the current process. Restarting with a different key invalidates existing access tokens.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
$env:EYE_ENV = "development"
$env:EYE_DOCS = "1"
$env:GEMINI_MODEL = "gemini-3.5-flash-lite"
$env:EYE_JWT_PRIVATE_KEY = (.\.venv\Scripts\python -c "from cryptography.hazmat.primitives.asymmetric import rsa; from cryptography.hazmat.primitives import serialization as s; print(rsa.generate_private_key(public_exponent=65537,key_size=2048).private_bytes(s.Encoding.PEM,s.PrivateFormat.PKCS8,s.NoEncryption()).decode())") -join "`n"
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

For live analysis, set `GEMINI_API_KEY` in the ignored `app/.env` file before starting FastAPI. Keep secrets out of the React build. Submitting a photo sends its processed contents to Google and may consume billable quota.

In a second terminal, start the frontend.

```powershell
cd frontend
npm ci
$env:VITE_API_BASE_URL = "http://localhost:8000"
npm run dev
```

Open [the local app](http://localhost:5173) or [local Swagger UI](http://localhost:8000/docs). For a quick check without a model call, visit [readiness](http://localhost:8000/health/ready) and expect `{"status":"ready"}`.

## Deployment

[Railpack](railpack.json) installs Python and Node.js. [Railway](railway.toml) builds the React client in same-origin mode and runs `python -m app.railway`. FastAPI serves the compiled UI alongside the API. The persistent volume holds `/data/eye_vision.db` and `/data/uploads`.

The main scaling constraint is the single worker. Multiple replicas would need shared storage and coordinated concurrency limits before they could safely serve the same users.

# Eye Vision - With AI

**AI-assisted crop screening with FastAPI, Google Gemini and SQLite**

[Open the live app](https://eye-vision-production.up.railway.app/) · [Follow a request](app/routes/analyse.py) · [Read the AI prompt](app/services/vision.py) · [Inspect the response schema](app/schemas/analysis.py)

Eye Vision turns a field photo into a private, searchable crop health report. A grower can review visible symptoms, compare severity across inspections and see what to check next. When the photo provides too little evidence, the API can ask for a clearer image.

The engineering challenge is deciding **when to trust a model response enough to save it**. Gemini interprets the image. The Python backend controls which images reach the model, what counts as a complete report, how much each account can submit and who can retrieve the result.

## App Screenshots

### Dashboard

![Eye Vision dashboard showing a maize assessment, recent activity and severity distribution](docs/screenshots/Dashboard.png)

*Main workspace displaying recent crop assessments, activity history and severity distribution scoped to the signed-in account.*

### Single Image Analysis

![Maize report with severe kernel deformation, an estimated score of 85 percent and a field inspection recommendation](docs/screenshots/Single_Analysis.png)

*Individual crop health report showing visible observations, model-suggested causes, an uncalibrated severity score (`85%`) and recommended next steps.*

### Batch Analysis

![Batch upload showing the three-image limit and the notice about sending photos to Gemini](docs/screenshots/Batch_Analysis.png)

*Batch upload interface enforcing the three-image (15 MiB combined) limit and displaying a notice before photos are sent to Gemini.*

### Analysis History

![Analysis history page showing searchable and filterable past crop reports](docs/screenshots/Analysis_History.png)

*Searchable, filterable and paginated list of past inspections returned by `GET /analyses` strictly for the authenticated owner.*

### Register & Login
<table>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/Register.png" alt="Eye Vision account registration screen">
<br><sub><b>Register:</b> Creates a new account using Argon2id password hashing.</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/Login.png" alt="Eye Vision login screen">
<br><sub><b>Login:</b> Signs the user in with an in-memory RS256 access token and a hardened refresh cookie.</sub>
</td>
</tr>
</table>

---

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

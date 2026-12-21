# Kamil Sarbian — Portfolio

[![CI](https://github.com/kamilSarbian/Portfolio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kamilSarbian/Portfolio/actions/workflows/ci.yml)

This repository contains my portfolio site and the FastAPI backend behind its live demos: JWT authentication with roles, zero-shot image classification with CLIP, image processing, a k-anonymity password breach check, and a contact workflow with optional AI-assisted triage.

- Portfolio: https://www.kamilsarbian.dev
- API docs (Swagger): https://api.kamilsarbian.dev/docs
- Other case studies: [below](#other-case-studies)

![Portfolio home page](docs/images/home.webp)

## Live demos

| Demo | What it shows |
| --- | --- |
| [Authentication API](https://www.kamilsarbian.dev/projects/auth-api) | Registration, OAuth2 password login, JWT-protected profile, admin-only user list, PostgreSQL persistence |
| [Image classifier](https://www.kamilsarbian.dev/projects/image-classifier) | OpenCLIP ViT-B-32 compares an upload against 250 built-in labels or your own, with no training |
| [Image editor](https://www.kamilsarbian.dev/projects/image-editor) | Resize, rotate and grayscale through an upload API built on Pillow |
| [Password checker](https://www.kamilsarbian.dev/projects/password-checker) | Have I Been Pwned range lookup; the browser hashes the password and sends only a 5-character prefix |
| [Contact form](https://www.kamilsarbian.dev/#contact) | SMTP delivery to the owner first, a static autoresponder, and optional AI triage sent only to the owner |

| Authentication | Classification | Image processing |
| --- | --- | --- |
| ![Auth demo after login, showing the profile response](docs/images/auth-demo.webp) | ![Classifier labelling a kitchen photo as Chef](docs/images/image-classifier.webp) | ![Image editor showing a grayscale result next to the original](docs/images/image-editor.webp) |

## Architecture

```mermaid
flowchart LR
  browser[Browser]
  spa["React + Vite SPA<br/>(Vercel)"]
  locale["Vercel function<br/>api/locale"]
  api["FastAPI<br/>(Render)"]
  db[("PostgreSQL<br/>(Neon)")]
  hibp[Have I Been Pwned]
  smtp[SMTP]
  jarvis["JARVIS service<br/>(VPS, Cloudflare Tunnel)"]
  llm[DeepSeek API]

  browser --> spa
  spa --> locale
  browser -- "HTTPS, JSON and uploads" --> api
  api --> db
  api --> hibp
  api --> smtp
  api -- "Bearer token, optional" --> jarvis
  jarvis --> llm
```

CLIP inference and image processing run inside the API process. The contact endpoint confirms success only after SMTP accepts the owner notification; the autoresponder and AI triage run afterwards as best-effort work. The visitor's acknowledgement never echoes the submitted text, so the form cannot send arbitrary content from the owner's mailbox.

## Security and reliability

- **Auth:** the API refuses to start without a `JWT_SECRET` of at least 32 characters; tokens are HMAC-signed and must carry `exp`, `iat` and `sub`. Passwords use bcrypt (cost 12) with the 72-byte input limit validated up front, and emails are normalised before the unique lookup.
- **Uploads:** oversized bodies are rejected before multipart parsing. Only real JPEG, PNG and WebP files are accepted, and the pixel count is checked before decoding.
- **Capacity:** image processing and CLIP run in bounded worker pools that answer `503 server_busy` instead of queueing without limit. Per-client rate limits protect auth, contact, password and upload endpoints.
- **Errors:** every error has a stable `error_code`. The frontend translates it into EN, PL or NO and never shows backend `detail` text; validation errors list field paths without echoing submitted values.
- **Frontend:** every API call has a timeout and can be cancelled. An expired token ends the demo session, and a route chunk missing after a deploy triggers a single reload instead of a blank page.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## API

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/backend/auth/register` | No | Register a user |
| POST | `/backend/auth/login` | No | OAuth2 password login, returns a JWT |
| GET | `/backend/users/profile` | User | Current user |
| GET | `/backend/users` | Admin | List users |
| POST | `/backend/image/process` | No | Process an uploaded image |
| GET | `/backend/ml/info` | No | Model metadata |
| GET | `/backend/ml/examples` | No | Label presets |
| POST | `/backend/ml/classify` | No | Classify an uploaded image |
| GET | `/backend/password/range/{prefix}` | No | Breach counts for a 5-character SHA-1 prefix |
| POST | `/backend/contact/send` | No | Contact form |
| GET | `/health`, `/version` | No | Health check and version |

Error responses share one shape:

```json
{
  "error_code": "validation_error",
  "detail": "Request validation failed.",
  "fields": [{ "field": "body.email", "type": "value_error" }]
}
```

## Run locally

Requirements: Python 3.12, Node.js 22 or newer, and Docker for PostgreSQL. The commands are for PowerShell on Windows.

```powershell
# 1. A disposable PostgreSQL (data disappears when the container stops)
docker run -d --rm --name portfolio-pg -e POSTGRES_USER=portfolio -e POSTGRES_PASSWORD=portfolio -e POSTGRES_DB=portfolio -p 127.0.0.1:15432:5432 --tmpfs /var/lib/postgresql/data postgres:17-alpine

# 2. Backend dependencies in a virtual environment at the repository root
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt

# 3. Configuration: copy the template, then set DATABASE_URL and JWT_SECRET
Copy-Item backend/.env.example backend/.env
#    DATABASE_URL=postgresql+psycopg2://portfolio:portfolio@127.0.0.1:15432/portfolio
#    JWT_SECRET: generate with  python -c "import secrets; print(secrets.token_urlsafe(48))"

# 4. Create the schema, then start the API on http://127.0.0.1:8000 (Swagger at /docs)
cd backend; alembic upgrade head; cd ..
.\run-backend.ps1

# 5. In a second terminal, start the frontend on http://localhost:5173
npm ci
npm run dev
```

The Vite dev server proxies `/backend/*` to the local API, so local work never reaches production, and `/close-api/*` to the deployed Nordic Hearth Close demo; set `VITE_API_BASE` in `.env` only to point elsewhere. The first classification downloads the CLIP weights (several hundred MB). Contact email and JARVIS stay disabled until configured in `backend/.env`, and the language falls back to English locally because IP-based detection runs only on Vercel.

## Tests and quality checks

```powershell
npm run check                              # whole frontend pipeline
pip install -r backend/requirements-dev.txt
ruff check backend; black --check backend; isort --check-only backend
pip-audit -r backend/requirements.txt
python -m pytest -q                        # backend tests
```

`npm run check` runs ESLint, translation parity across EN/PL/NO, SEO and internal link validation, a secret scan, a check that blocks committed PDF and office documents, frontend unit tests, the production build, route HTML tests, and a bundle size report.

The authentication tests run against real PostgreSQL, each in a transaction that is rolled back. Locally they use a second database in the same container and are skipped without `TEST_DATABASE_URL`:

```powershell
docker exec portfolio-pg createdb -U portfolio portfolio_test
$env:DATABASE_URL = "postgresql+psycopg2://portfolio:portfolio@127.0.0.1:15432/portfolio_test"
$env:TEST_DATABASE_URL = $env:DATABASE_URL
cd backend; alembic upgrade head; python -m pytest -q; cd ..
```

CI runs on every pull request and on `main`. The frontend job runs `npm run check`. The backend job runs the linters and `pip-audit`, then `alembic upgrade head`, `alembic check` (models match migrations), the tests against a PostgreSQL service with skipping disabled, and a migration downgrade round trip.

## Project structure

```text
api/             Vercel function for IP-based language detection
backend/
  core/          settings, database, security, errors, upload limits, worker pools
  migrations/    Alembic migrations
  models/        SQLAlchemy models
  routers/       API routes
  schemas/       request and response models
  services/      business logic and integrations (CLIP, images, HIBP, email)
  tests/         pytest suite
docs/            README images and archived release reports
public/          static assets
qa/              bundle baseline and translation review
scripts/         quality checks and route HTML generation
src/
  components/    UI components and demo widgets
  pages/         home page and case studies
  i18n/          EN, PL and NO translations
  seo/           route metadata
tests/           frontend unit and build tests
```

## Deployment

A push to `main` deploys the frontend to Vercel and the API to Render; the database is Neon PostgreSQL. After the SPA build, `scripts/generate-route-html.mjs` writes an HTML file with route-specific English metadata for every indexable route, so crawlers that do not run JavaScript still get titles, descriptions and canonical URLs. First-time visitors get Norwegian or Polish based on their IP country and English otherwise; a language chosen in the navbar always wins.

The v1.0.0 QA and deployment reports are archived in [`docs/releases/v1.0.0`](docs/releases/v1.0.0).

## Demo limitations

- Access tokens only: no refresh tokens, password reset or email verification. Ending a session just forgets the token in the browser.
- Registration is open and the demo account is shared. New accounts get the `user` role; admin rights are assigned in the database.
- Rate limits live in process memory, which suits the single Render instance. Several instances would need a shared store such as Redis.
- CLIP runs on CPU, one classification at a time; other requests wait briefly and then receive `503 server_busy`.
- Unknown routes show a client-side 404 page that is served with HTTP 200 by the SPA fallback.

## Other case studies

- **[Nordic Hearth](https://www.kamilsarbian.dev/projects/nordic-hearth)**: restaurant ordering and analytics with React, TypeScript, FastAPI and PostgreSQL. [Live demo](https://nordic.kamilsarbian.dev) · [Source](https://github.com/kamilSarbian/Restaurant_Ordering_Analytics)
- **[NOVA Market](https://www.kamilsarbian.dev/projects/nova-market)**: Flask e-commerce with PostgreSQL, Stripe Sandbox Checkout and signed webhooks. [Live demo](https://nova.kamilsarbian.dev) · [Source](https://github.com/kamilSarbian/E-commerce_NOVA_Market)
- **[Nordic Hearth Close](https://www.kamilsarbian.dev/projects/nordic-hearth-close)**: restaurant day close demo with signed webhooks, Z reports and SAF-T export in ASP.NET Core and PostgreSQL. [API docs](https://close.kamilsarbian.dev/swagger) · [Source](https://github.com/kamilSarbian/Nordic_Hearth_Close)
- **[JARVIS](https://www.kamilsarbian.dev/projects/jarvis-ai-environment)**: a private OpenClaw-based AI automation environment on a Linux VPS.
- **[Living Startpakke](https://www.kamilsarbian.dev/projects/living-startpakke)**: research-led product discovery with a concept prototype.
- **[Hospitality WordPress](https://www.kamilsarbian.dev/projects/hospitality-wordpress)**: an independent block-theme modernisation prototype.
- **[Hand Tracking Effects](https://www.kamilsarbian.dev/projects/hand-tracking)**: gesture-controlled drawing and capture with OpenCV and MediaPipe. [Source](https://github.com/kamilSarbian/Hand-Tracking-Project)

## License

The source code is available under the [MIT License](LICENSE). Texts, photographs, screenshots and other personal content are not covered and remain all rights reserved; see [NOTICE.md](NOTICE.md).

## Author

**Kamil Sarbian**, software developer: Python backends, web applications and API integrations.
[LinkedIn](https://www.linkedin.com/in/kamil-sarbian/) · [GitHub](https://github.com/kamilSarbian)

# FitMatch

Find the right clothing size from any online shop's size chart.

Every brand cuts clothes differently and shows its size chart in a different format: different units, different measurements, sometimes only an image. FitMatch reads the chart from a screenshot, compares it with your body measurements, and recommends a size with a confidence level and the reasons behind it.

![Find my size page](docs/screenshots/find-my-size.png)

*Demo with a sample chart.*

## How it works

1. You save your body measurements (chest, waist, hip) once.
2. You upload a screenshot of a shop's size chart.
3. A vision model reads the image into structured JSON, which is validated before it is used.
4. The app shows you what it read, so you can compare it with the shop's chart.
5. A rule-based matcher converts units, tells body charts from garment charts, allows for how loose each garment should be, and returns a size, a confidence level, and a plain-language explanation.
6. Every recommendation is saved to your history.

## Features

- Account registration and login (Argon2 password hashing, expiring tokens)
- Chart reading with two free backends: Google's Gemini free tier, or a local vision model through Ollama
- Unit conversion, body vs garment charts, flat-width detection, and fit-type adjustments
- Honest confidence: high, medium or low, with the numbers behind every answer
- Recommendation history with paging
- An evaluation setup that measures how often the chart reader is right

## Tech stack

| Part | Technology |
|---|---|
| Backend | Python, FastAPI, Pydantic |
| Database | PostgreSQL, SQLAlchemy 2, Alembic migrations |
| Auth | JWT (PyJWT), Argon2 (pwdlib) |
| Chart reading | Gemini API (free tier) or Ollama (local) |
| Frontend | React, Vite, React Router |
| Tests | pytest, Vitest, Testing Library |

## Project structure

```
fitmatch/
├── backend/
│   ├── app/
│   │   ├── api/          # routers: auth, measurements, charts, recommendations
│   │   ├── core/         # settings, password and token handling
│   │   ├── schemas/      # Pydantic models
│   │   └── services/     # extractor.py (chart reader), matcher.py, fit_rules.py, units.py
│   ├── alembic/          # database migrations
│   ├── eval/             # evaluation scripts for the reader and the matcher
│   ├── scripts/          # small command-line helpers
│   └── tests/
└── frontend/
    └── src/              # api.js, pages/, components/
```

## Getting started

### Requirements

- Python 3.10 or newer
- Node.js (current LTS)
- PostgreSQL 16 (or any recent version)
- A free chart-reading backend: a Gemini API key from Google AI Studio, or [Ollama](https://ollama.com) with a vision model

### 1. Database

```sql
CREATE USER fitmatch WITH PASSWORD 'choose-a-dev-password';
CREATE DATABASE fitmatch OWNER fitmatch;
```

### 2. Backend

```bash
git clone https://github.com/<your-username>/fitmatch.git
cd fitmatch/backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env`:

```
DATABASE_URL=postgresql+psycopg://fitmatch:choose-a-dev-password@localhost:5432/fitmatch
SECRET_KEY=<at least 32 random characters>
BACKEND=gemini                    # or: ollama
GEMINI_API_KEY=<your key>
GEMINI_MODEL=<a free-tier vision model from AI Studio>
OLLAMA_MODEL=gemma3:4b
```

Generate a secret with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Never commit `.env`.

Create the tables and start the API:

```bash
alembic upgrade head
uvicorn app.main:app --reload
```

The API runs at `http://localhost:8000`, with interactive docs at `/docs`.

### 3. Frontend

```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8000" > .env
npm run dev
```

Open `http://localhost:5173`. Use `localhost`, not `127.0.0.1`, because the API's CORS setting allows only `http://localhost:5173`.

## Tests

```bash
cd backend && python -m pytest -q     # unit and API tests, no model or database server needed
cd frontend && npm test               # component and flow tests with a fake API
```

Backend tests replace the chart reader with a fake and run on in-memory SQLite, so they cost nothing and never touch your database.

## Evaluation

The chart reader is measured, not assumed. From `backend/`:

```bash
python -m eval.run_eval        # extraction accuracy on your hand-labelled size charts
python -m eval.run_fit_eval    # matcher accuracy on real "this size fit me" cases
```

Each run appends a row to a CSV log, so changes to the prompt or the rules can be compared.

| Check | Result |
|---|---|
| Charts read fully correctly | — |
| Matcher: exact size match | — |
| Matcher: within one size | — |

Size chart screenshots and personal measurements are not committed to this repository (see `.gitignore`).

## API overview

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Create an account, get a token |
| GET | `/auth/me` | Current user |
| GET, PUT | `/me/measurements` | Read or replace saved measurements |
| POST | `/charts` | Upload a chart image and read it |
| GET | `/charts/{id}` | Read one stored chart |
| POST | `/charts/{id}/recommend` | Get a size recommendation |
| GET | `/recommendations` | History, with `limit` and `offset` |

## Known limitations

- Only chest, waist and hip are compared. Length, shoulder, sleeve and inseam are ignored.
- The fit allowances are starter values tuned on a small number of cases, and there is no stretch or brand awareness.
- Chart reading depends on the model and the image quality. The app shows what it read so you can check it.
- Free-tier APIs have rate limits, and local models need enough memory and are slower.
- Not ready for public deployment: there is no login rate limiting, no email verification, no password reset, and the login token is kept in the browser's `localStorage`.
- Uploaded images are stored unencrypted on the server's disk.

## Roadmap

- Compare against a garment you already own and like
- Mine product reviews for "runs small" and "runs large"
- Read fabric and fit type from product descriptions
- A "did it fit?" feedback loop to improve the rules
- Browser extension that reads the size chart from the page directly
- Free-tier deployment with HTTPS and rate limiting

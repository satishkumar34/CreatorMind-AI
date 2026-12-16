<<<<<<< HEAD
# CreatorMind AI

**Create Smarter. Grow Faster.** An agentic content-creation app for Instagram, Facebook and YouTube creators.
React + TypeScript + Tailwind, FastAPI, SQLAlchemy/Alembic, and a model deployed in Ollama (local AI).

> **AI provider:** Ollama running locally. No cloud API key is required. The app has not yet been verified against your particular Ollama installation and model.

## Features
- Captions, hashtags, descriptions, titles, video scripts, content ideas, multi-platform repurposing
- Local AI assistant with tools to search and save items in your content library
- Accounts, private history, searchable library, preferences, dark/light theme

## How the AI works
- Generators request JSON from the configured Ollama model, validate it with Pydantic, then run deterministic quality checks and one revision if needed.
- The assistant uses Ollama chat completions and local function tools for searching and saving the user's library.
- Live web search, hosted code interpreter, and cloud file uploads are disabled in local mode. Paste text into chat instead.

## Quick start
1. Install Ollama from https://ollama.com/download/windows.
2. Run `ollama pull qwen2.5:1.5b` and test with `ollama run qwen2.5:1.5b`.
3. Copy `.env.example` to `.env`. The defaults use `http://127.0.0.1:11434` and `qwen2.5:1.5b`.
4. Start the backend and frontend using the steps below.

## Local development
Tested with Python 3.13 and Node 22.
```bash
cp .env.example .env
python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r backend/requirements-dev.txt
alembic -c backend/alembic.ini upgrade head
uvicorn app.main:app --app-dir backend --reload   # API on :8000, Swagger at /api/docs
# second terminal
cd frontend && npm ci && npm run dev              # UI on http://localhost:5173
```

## Ollama configuration
```env
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:1.5b
OLLAMA_TEMPERATURE=0.7
OLLAMA_TIMEOUT_SECONDS=180
ENABLE_WEB_SEARCH=false
ENABLE_CODE_INTERPRETER=false
```
Ollama's local OpenAI-compatible endpoint is used by the backend. It does not require an API key. Make sure the Ollama desktop app/server is running before using AI features.

References: [Ollama API](https://docs.ollama.com/api) · [OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility)

### Known local-mode limits
- Live web search is not included; research requests are clearly marked as not live.
- The code interpreter and assistant file uploads are disabled.
- The assistant can search and save items in the app's own content library.
- Local model quality and speed depend on your computer and selected model.

## Tests
```bash
pytest -q          # 43 tests; the model is mocked, so no paid calls
cd frontend && npm run build
```
Manual checks: [docs/TESTING_CHECKLIST.md](docs/TESTING_CHECKLIST.md). Endpoints: [docs/API.md](docs/API.md).
Deployment: configure a local or hosted Ollama server and protect the backend with production secrets before exposing it publicly.

## Security
Argon2 password hashes; HttpOnly SameSite cookie (Bearer token also accepted) revoked on logout; Origin
check on writes; per-user filtering on every query; request size limits; rate limits on login and AI;
secrets only on the server; errors never include provider details.

## Known limits
- Rate limits are in memory: run one instance, or move them to Redis before scaling out.
- No email verification or password reset (needs an email service).
- Answers are not streamed; long agent runs show a waiting indicator.
- - Hashtags are AI suggestions, never verified trend data.

## Layout
`frontend/src` (components, pages, layouts, services, hooks, types, styles) ·
`backend/app` (api, core, models, schemas, services, prompts, database) · `backend/alembic` · `tests` · `docs`
=======
# CreatorMind-AI
AI-powered content creation platform using React, FastAPI and Ollama.
>>>>>>> a0291190acdc728df939e1fa762b6a5fa742bc9e

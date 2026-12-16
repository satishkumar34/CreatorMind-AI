# API

Interactive docs: `/api/docs` (Swagger). Schema: `/api/openapi.json`.
Auth: the `cm_session` cookie set at login, or `Authorization: Bearer <access_token>`.
Errors: `{"success": false, "error": {"code": "...", "message": "..."}}`.

| Method and path | Purpose |
|---|---|
| POST /api/auth/register, /login, /logout | account session |
| GET /api/auth/me | current user |
| PUT /api/auth/profile, /password · DELETE /api/auth/account | account settings |
| POST /api/generate/{caption, hashtags, description, title, script, ideas, repurpose} | generators |
| POST /api/chat | `{message, session_id?, attachment_ids?, web_search, code_interpreter}` |
| POST /api/chat/upload | disabled in local Ollama mode (501) |
| GET /api/chat/sessions, /sessions/{id} · DELETE /sessions/{id} | conversations |
| GET /api/chat/files/{id} | reserved; local code interpreter is disabled |
| POST /api/content/save · GET /api/content | library; filters `q`, `content_type`, `platform`, `page` |
| GET, PUT, DELETE /api/content/{id} | one item |
| GET /api/dashboard/stats, /recent | real counts from the database |
| GET, PUT /api/settings | preferences |
| GET /api/status, /api/health | configuration flags, liveness |

Generator example:
```json
POST /api/generate/caption
{"topic": "Bhangra at a college fest", "platform": "instagram", "category": "Dance",
 "language": "English", "tone": "energetic", "length": "medium", "variations": 3, "research": true}
```
The response has `success`, `content_type`, `platform`, the result fields (`variations`, `hashtags`),
`content_id`, `sources`, `agent_steps` and `warnings`.

Status codes: 401 not logged in · 404 not found or not yours · 413 too large · 422 invalid input or
filtered · 429 rate limit · 502 AI error or malformed answer · 503 AI not configured · 504 AI timeout.

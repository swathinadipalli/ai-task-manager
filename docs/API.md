# API Reference

Base URL: `http://localhost:4000/api` (in development the client reaches it through the Vite proxy at `/api`).

All request and response bodies are JSON. Private endpoints need the header:

```
Authorization: Bearer <token>
```

## Error format

Every error has the same shape, so the client handles errors in one place:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "password", "message": "Password must be at least 8 characters" }]
  }
}
```

| Status | Meaning |
|---|---|
| 400 | Validation failed, malformed JSON, or invalid id |
| 401 | Missing, invalid or expired token; wrong email/password |
| 404 | Route not found, or task not found (including another user's task) |
| 409 | Email already registered |
| 422 | The AI declined the request |
| 429 | Rate limit hit (login/register, or AI calls) |
| 502 / 503 / 504 | AI provider error, misconfiguration or timeout |
| 500 | Unexpected server error (no stack trace in production) |

---

## Auth

### `POST /auth/register`

| Field | Type | Rules |
|---|---|---|
| name | string | 2-60 chars |
| email | string | valid email, unique (stored lowercase) |
| password | string | 8-128 chars, at least one letter and one number |

**201** `{ "user": User, "token": "<jwt>" }`

### `POST /auth/login`

`{ "email", "password" }` → **200** `{ "user": User, "token": "<jwt>" }`

Rate limited to 20 requests per 15 minutes per IP (both auth routes).

### `GET /auth/me` 🔒

**200** `{ "user": User }`

---

## Tasks 🔒

Every task endpoint only ever touches the signed-in user's tasks.

### `GET /tasks`

Query parameters (all optional):

| Param | Values | Default |
|---|---|---|
| search | text, case-insensitive match on title or description | none |
| status | `todo` \| `in_progress` \| `done` | none |
| priority | `low` \| `medium` \| `high` \| `urgent` | none |
| category | `work` \| `personal` \| `study` \| `health` \| `finance` \| `other` | none |
| overdue | `true` (past due and not done) | none |
| sortBy | `createdAt` \| `updatedAt` \| `dueDate` \| `priority` \| `title` \| `status` | `createdAt` |
| order | `asc` \| `desc` | `desc` |
| page | integer ≥ 1 | 1 |
| limit | 1-100 | 20 |

`sortBy=priority` sorts by rank (urgent > high > medium > low), not alphabetically. `sortBy=dueDate` always puts tasks without a deadline last.

**200**
```json
{
  "tasks": [Task],
  "pagination": { "page": 1, "limit": 20, "total": 42, "pages": 3 }
}
```

### `GET /tasks/stats`

**200**
```json
{
  "stats": {
    "total": 8,
    "byStatus":   { "todo": 5, "in_progress": 1, "done": 2 },
    "byPriority": { "low": 2, "medium": 3, "high": 2, "urgent": 1 },
    "byCategory": { "work": 3, "personal": 1, "study": 1, "health": 2, "finance": 1, "other": 0 },
    "overdue": 1,
    "dueThisWeek": 3,
    "completedLast7Days": 2,
    "completionRate": 25
  }
}
```

### `POST /tasks`

| Field | Type | Required | Notes |
|---|---|---|---|
| title | string | yes | 1-120 chars |
| description | string | no | up to 5000 chars |
| priority | enum | no | default `medium` |
| status | enum | no | default `todo` |
| category | enum | no | default `other` |
| dueDate | ISO date or datetime, or `null` | no | |
| subtasks | `[{ title, done? }]` | no | max 50 |
| aiGenerated | boolean | no | set by the client when AI filled in content |

**201** `{ "task": Task }`

### `GET /tasks/:id`

**200** `{ "task": Task }`. **404** if it doesn't exist or belongs to someone else.

### `PATCH /tasks/:id`

Any subset of the create fields (at least one). Setting `status` to `done` sets `completedAt`; moving it away from `done` clears it.

**200** `{ "task": Task }`

### `DELETE /tasks/:id`

**204** No content.

---

## AI 🔒

Rate limited to 15 requests per minute per user. Every response includes `provider` (`"claude"` or `"mock"`).

### `GET /ai/status`

**200** `{ "provider": "claude", "model": "claude-opus-5-5" }`

### `POST /ai/describe`

Writes a description and suggests priority, category and effort.

Request: `{ "title": "Fix checkout bug", "context": "optional notes" }`

```json
{
  "provider": "claude",
  "result": {
    "description": "Investigate and resolve ...",
    "suggestedPriority": "high",
    "suggestedCategory": "work",
    "estimatedMinutes": 90
  }
}
```

### `POST /ai/breakdown`

Splits a task into 3-8 ordered, actionable steps.

Request: `{ "title": "Study for exam", "description": "optional" }`

```json
{
  "provider": "claude",
  "result": {
    "subtasks": [{ "title": "List the topics to cover" }, { "title": "..." }],
    "tip": "Block time in your calendar for the first step."
  }
}
```

### `POST /ai/suggestions`

No body. Reads the user's open tasks (up to 30) and returns up to three focus recommendations. A `taskId` the model returns that is not one of the user's tasks is replaced with `null`.

```json
{
  "provider": "claude",
  "result": {
    "summary": "You have 6 open tasks, 1 overdue.",
    "suggestions": [
      { "title": "Clear the overdue bug fix", "detail": "...", "taskId": "6b20..." }
    ]
  }
}
```

---

## Objects

**User**
```json
{ "id": "6b20...", "name": "Demo User", "email": "demo@taskflow.dev", "createdAt": "...", "updatedAt": "..." }
```

**Task**
```json
{
  "id": "6b20...",
  "owner": "6b20...",
  "title": "Prepare Q3 sales report",
  "description": "...",
  "priority": "high",
  "status": "in_progress",
  "category": "work",
  "dueDate": "2026-12-17T18:29:59.000Z",
  "completedAt": null,
  "subtasks": [{ "id": "6b20...", "title": "Export data from CRM", "done": true }],
  "aiGenerated": false,
  "createdAt": "...",
  "updatedAt": "..."
}
```

## Quick test with curl

```bash
TOKEN=$(curl -s localhost:4000/api/auth/login -H 'content-type: application/json' \
  -d '{"email":"demo@taskflow.dev","password":"demo1234"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

curl -s "localhost:4000/api/tasks?sortBy=priority&order=desc" -H "authorization: Bearer $TOKEN"
curl -s localhost:4000/api/ai/breakdown -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -d '{"title":"Launch marketing website"}'
```

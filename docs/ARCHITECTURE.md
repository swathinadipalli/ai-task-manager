# Architecture & Technical Decisions

## Overview

```
┌──────────────────────────┐        ┌──────────────────────────────────────────┐        ┌──────────────┐
│  React SPA (Vite)        │  JSON  │  Express API                              │        │   MongoDB    │
│                          │ ─────► │                                           │ ─────► │  users       │
│  pages → components      │  JWT   │  routes → validate(zod) → requireAuth     │        │  tasks       │
│  hooks (useTasks)        │ ◄───── │        → controllers → models (Mongoose)  │        └──────────────┘
│  AuthContext             │        │                    ↘ services/ai          │
│  api/http (fetch wrap)   │        │                       ├─ claudeProvider ──┼──► Claude API
└──────────────────────────┘        │                       └─ mockProvider     │
                                    │  errorHandler (one error shape)           │
                                    └──────────────────────────────────────────┘
```

A request goes through the same steps every time:

1. **Route** (`src/routes/index.js`) declares the middleware chain, so it's clear which routes are private, validated and rate-limited.
2. **`validate(schema)`** parses the body, query or params with zod. Unknown fields are dropped, types are coerced, and bad input becomes a `400` with per-field details. Controllers read only `req.valid.*`.
3. **`requireAuth`** verifies the JWT and loads the user.
4. **Controller** does the work. Every task query is scoped by `owner`.
5. **`errorHandler`** turns any thrown error (an `ApiError`, a Mongoose error, a duplicate key) into `{ error: { message, details? } }`. Express 5 forwards errors from async handlers on its own, so there are no `try/catch` blocks or `asyncHandler` wrappers.

## Folder structure

```
server/src
├── config/        env.js (zod-validated env, fails fast), db.js
├── models/        User, Task (+ embedded subtasks)
├── validators/    zod schemas per resource
├── middleware/    auth, validate, errorHandler
├── controllers/   auth, task, ai
├── services/ai/   provider interface, Claude + mock providers, output schemas
├── routes/        single router, the API's table of contents
└── app.js / server.js   app factory (used by tests) / process entry point

client/src
├── api/           http.js (fetch wrapper, token, errors), index.js (endpoint functions)
├── context/       AuthContext (session state, login/register/logout)
├── hooks/         useTasks (data + mutations), useDebounce
├── components/
│   ├── ui/        Button, Field, Modal, Badge, Spinner, EmptyState, ErrorState
│   ├── layout/    AppLayout, ProtectedRoute / GuestRoute
│   ├── tasks/     TaskCard, TaskForm, TaskFilters
│   ├── stats/     StatsOverview (cards + charts)
│   └── ai/        AiSuggestions
├── pages/         AuthPage (login + register), DashboardPage
└── utils/         constants (enums mirror the server), date formatting
```

## Database design

**Users**: `name`, `email` (unique, lowercase), `password` (bcrypt hash, `select: false`), timestamps.

**Tasks**: `owner → User` (1:N), `title`, `description`, `priority`, `status`, `category`, `dueDate`, `completedAt`, `subtasks[]`, `aiGenerated`, timestamps.

| Decision | Why |
|---|---|
| Subtasks are **embedded**, not a separate collection | They are always read and written with their parent, never queried alone, and bounded (≤ 50). Embedding means one read and one atomic write. |
| `owner` is a reference with an index | Tasks are queried per user and can grow without limit, so they can't be embedded in the user document. |
| Compound index `{ owner, status, dueDate }` | Matches the dashboard's main query: my tasks, by status, by deadline. |
| `completedAt` is kept by a `pre('save')` hook | It stays correct whichever code path changes `status`, and it powers the "completed in the last 7 days" stat. Updates use `doc.save()` rather than `findOneAndUpdate` so the hook runs. |
| Enums are stored as strings | Readable in the database. Priority sorting uses `$indexOfArray` to sort by rank instead of alphabetically. |
| Stats use one `$facet` aggregation | All dashboard numbers come from a single database round trip. |

## Security

- **Passwords**: bcrypt with cost 12. The hash is never selected by default and is removed in `toJSON`.
- **JWT**: signed with a secret of at least 32 characters, read from the environment (startup fails if it's missing or short), 7-day expiry. `requireAuth` re-checks that the user still exists.
- **Authorization**: every task query includes `owner: req.user._id`. Another user's task returns **404, not 403**, so ids can't be probed. Covered by a test.
- **Input validation**: zod on every route (body, query, params). Search input is regex-escaped. Body size is capped at 100 KB.
- **Account enumeration**: login returns the same message for an unknown email and a wrong password.
- **Rate limiting**: auth routes per IP; AI routes per user, because AI calls cost money.
- **Headers/CORS**: `helmet`, and CORS limited to `CLIENT_ORIGIN`.
- **Secrets**: only `.env.example` files are committed; `.gitignore` excludes `.env*`. The API key stays on the server and the browser never sees it.
- **Prompt injection**: user text goes into the prompt inside XML tags, and the system prompt tells the model to treat it as data. AI output is schema-validated, and a `taskId` the model invents is discarded.

**Trade-off:** the JWT is kept in `localStorage`, which is simple and works across origins when the client and API are deployed separately, but readable by XSS. React escapes output by default and nothing renders raw HTML. A production system would use an httpOnly, SameSite cookie with CSRF protection.

## AI integration

**Provider interface (strategy pattern).** `services/ai/index.js` exports one object with `generateDescription`, `breakdownTask` and `suggestFocus`. At startup it picks:

- **Claude** (`claudeProvider.js`) when `ANTHROPIC_API_KEY` is set. It uses the official `@anthropic-ai/sdk`.
- **Mock** (`mockProvider.js`) otherwise. It is deterministic and keyword-based, with simulated latency, and makes no network calls. This satisfies the brief's "clearly documented mock AI service" option, and lets tests and demos run without a key.

Both providers return data matching the same zod schemas (`schemas.js`), so the controllers and the React client don't depend on which one is active. Every response includes `provider`, and the UI notes when the mock produced a result.

**Structured outputs instead of parsing text.** The Claude provider calls `messages.parse()` with `output_config.format` built from the zod schema. The API guarantees JSON matching the schema, and the SDK validates it, so there is no fragile "extract JSON from the reply" code.

**Reliability:**
- `effort: "low"`: these are short, interactive requests where latency matters more than deep reasoning.
- 60 s timeout, and 2 automatic retries with backoff for 429, 5xx and network errors (SDK built-in).
- Server-side refusal fallback (`fallbacks: "default"`): if a safety classifier declines, the API retries on a fallback model within the same call.
- `stop_reason` is checked. A refusal returns a `422` with a friendly message; a truncated or unparseable result returns a `502`.
- SDK errors are mapped to user-safe `ApiError`s by type (`AuthenticationError → 503`, `RateLimitError → 429`, timeouts → `504`). Provider error text is logged but never sent to the client.

**UI states.** Each AI button shows its own spinner and disables the other AI button while a request runs. Errors appear inline with a retry, and results are written into the form fields so the user can edit them before saving. Nothing is saved automatically. Suggestions run only on request, because each one is a paid API call.

## Frontend decisions

- **No state library.** Server state lives in a `useTasks` hook (fetch, mutate, refresh); session state lives in `AuthContext`. Redux or React Query would be more machinery than this app needs.
- **Optimistic updates** for status toggles, rolled back by re-fetching on failure.
- **Debounced search** (350 ms) with `AbortController`, so a late response for an old query can't overwrite a newer one.
- **Server-side filtering, sorting and pagination**, which keeps working as the task list grows.
- **Native `<dialog>`** for modals, which gives focus trapping, Esc to close and a backdrop with correct accessibility.
- **Accessibility**: labelled inputs with `aria-invalid` and `aria-describedby`, `role="alert"` on errors, `aria-live` on the AI panel.
- **Code splitting**: the dashboard, including the charting library, is lazy-loaded after login, which brings the login page bundle from 726 KB down to 281 KB.
- **Responsive**: CSS grid, with breakpoints at 1000, 760 and 560 px. On mobile the sidebar moves above the list and modals go full screen. Dark mode follows the OS setting.

## Testing

`server/tests/api.test.js` runs the real Express app against an in-memory MongoDB with the mock AI provider (11 tests):

- register, login, duplicate email, weak password, missing or invalid token
- full CRUD lifecycle, including the `completedAt` behaviour
- **cross-user isolation**: user B can't read, update, delete or list user A's tasks
- search, filters, priority-rank sort, due-date sort with missing dates last, overdue filter, stats
- AI endpoints: response shapes, input validation, and `taskId` checking

## What I would add next

httpOnly cookie sessions with refresh tokens, React component tests (Vitest + Testing Library), streaming AI responses, drag-and-drop Kanban columns, recurring tasks, and CI (GitHub Actions running tests and the build).

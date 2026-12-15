# TaskFlow AI

A full-stack, responsive task and productivity manager with AI assistance. Users sign up, manage tasks with priorities, statuses, deadlines and categories, track their progress on a dashboard, and use AI to write task descriptions, break large tasks into steps, and suggest what to focus on next.

**Stack:** React 19 (Vite) · Node.js · Express 5 · MongoDB (Mongoose) · JWT · Zod · Claude API (Anthropic SDK)

> Built for the SyncSaS Technologies practical assignment.
> SyncSaS Technologies on GitHub: **TODO: add the organization link here (https://github.com/...)**

![Dashboard](docs/screenshots/03-dashboard.png)

---

## Features

**Authentication**
- Register and log in with JWT. Passwords are hashed with bcrypt.
- Protected routes on both the client and the API. Your session is restored on reload, and you are logged out automatically when the token expires.
- Inline validation errors from the client and the server. Login attempts are rate-limited.

**Task management**
- Create, view, edit and delete tasks.
- Priority (low → urgent), status (to do / in progress / done), deadline, category, and a checklist of steps (subtasks).
- One-click status toggle on each task card, with an optimistic update.
- **Search** (debounced), **filters** for status, priority and category, **sorting** (newest, oldest, due date, priority rank, title), and pagination.
- Overdue tasks are highlighted, and deadlines read as relative dates ("Due tomorrow", "2 days overdue").

**Dashboard and statistics**
- Cards for total, completion rate, due this week, and overdue.
- Progress bar, status donut chart, and priority bar chart.
- Status breakdown with click-to-filter.

**AI assistance**
- ✨ **Generate description**: writes an actionable description from the title, and suggests priority, category and an effort estimate.
- ✨ **Break into steps**: splits a big task into 3-8 concrete subtasks, plus a tip.
- ✨ **Focus suggestions**: reviews your open tasks and deadlines and recommends up to 3 next actions, linked to the tasks.
- Loading, error and retry states. AI results fill the form so you can review and edit them before saving.
- Uses **Claude** when `ANTHROPIC_API_KEY` is set, and otherwise a **documented mock AI** that needs no key (see [AI providers](#ai-providers)).

**UX**
- Responsive from 360 px phones to desktop, with dark mode that follows the OS.
- Loading, empty ("no tasks yet" / "no matches") and error states throughout.
- Accessible forms, keyboard-friendly native dialogs, and toast notifications.

## Screenshots

| | |
|---|---|
| ![Login](docs/screenshots/01-login.png) Login | ![Validation](docs/screenshots/02-login-validation.png) Validation errors |
| ![AI suggestions](docs/screenshots/04-ai-suggestions.png) AI focus suggestions | ![AI task form](docs/screenshots/06-ai-task-form.png) AI description and step breakdown |
| ![Search](docs/screenshots/05-search.png) Search | ![Mobile](docs/screenshots/07-mobile.png) Mobile layout |

---

## Getting started

### Prerequisites
- Node.js 20+
- MongoDB: any **one** of the following
  - nothing (use the in-memory option below), or
  - Docker (`docker compose up -d`), or
  - a free MongoDB Atlas cluster

### 1. Install

```bash
git clone <this-repo-url> taskflow-ai
cd taskflow-ai
npm run install:all          # installs server/ and client/
```

### 2. Configure environment

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env   # optional; the defaults work locally
```

Edit `server/.env` and at minimum set `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Run

**Option A: zero setup (in-memory database, demo data included)**

```bash
npm run dev:server:memory    # API on http://localhost:4000, seeds a demo account
npm run dev:client           # in a second terminal: http://localhost:5173
```

Log in with **demo@taskflow.dev / demo1234**. Data is lost when the server stops.

**Option B: persistent MongoDB**

```bash
docker compose up -d         # or set MONGODB_URI in server/.env to your Atlas URI
npm run seed --prefix server # optional demo account
npm run dev:server
npm run dev:client
```

### 4. Test

```bash
npm test                     # 11 API integration tests against an in-memory MongoDB
```

---

## Environment variables

### `server/.env`

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development` \| `production` \| `test` |
| `PORT` | no | `4000` | API port. Not 5000: macOS AirPlay uses it. |
| `MONGODB_URI` | **yes** | none | MongoDB connection string |
| `JWT_SECRET` | **yes** | none | At least 32 characters. The server refuses to start without it. |
| `JWT_EXPIRES_IN` | no | `7d` | Token lifetime |
| `CLIENT_ORIGIN` | no | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `AI_PROVIDER` | no | `auto` | `auto` (Claude if a key is set, else mock) \| `claude` \| `mock` |
| `ANTHROPIC_API_KEY` | no | empty | Enables real AI. Get one at https://console.anthropic.com |
| `ANTHROPIC_MODEL` | no | `claude-opus-5-5` | Claude model id |

### `client/.env`

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL. Leave empty locally (Vite proxies `/api`). In production, e.g. `https://your-api.onrender.com/api`. |

The environment is validated with zod at startup, and a missing or invalid value stops the server with a clear message. No secrets are in the source code; only `.env.example` templates are committed.

---

## AI providers

| Provider | When it's used | What it does |
|---|---|---|
| **Claude** (`server/src/services/ai/claudeProvider.js`) | `ANTHROPIC_API_KEY` is set | Calls the Claude API through the official `@anthropic-ai/sdk`, using **structured outputs** (zod schema → JSON the API guarantees), low effort for fast replies, retries, timeouts, and a server-side refusal fallback. |
| **Mock** (`server/src/services/ai/mockProvider.js`) | No key, or `AI_PROVIDER=mock` | **Makes no external calls.** Keyword rules (bug, report, study, bill, …) choose a category, priority, effort estimate and a step template. Suggestions rank open tasks by overdue status, priority and deadline. It adds 600 ms of fake latency so loading states are visible. |

Both return exactly the same response shapes (`server/src/services/ai/schemas.js`). API responses include `"provider": "claude" | "mock"`, and the UI labels results that came from the mock.

---

## Project structure

```
taskflow-ai/
├── client/                 React SPA (Vite)
│   └── src/{api,context,hooks,components/{ui,layout,tasks,stats,ai},pages,utils}
├── server/                 Express REST API
│   ├── src/{config,models,validators,middleware,controllers,services/ai,routes}
│   ├── scripts/            seed + in-memory dev database
│   └── tests/              integration tests
├── docs/
│   ├── API.md              endpoint reference
│   ├── ARCHITECTURE.md     architecture, schema and technical decisions
│   └── screenshots/
└── docker-compose.yml      local MongoDB
```

## Documentation

- **[API reference](docs/API.md)**: every endpoint, its parameters, responses and errors.
- **[Architecture and decisions](docs/ARCHITECTURE.md)**: request flow, database schema and indexes, security, AI design, trade-offs.

### Database schema (summary)

```
User  { _id, name, email (unique), password (bcrypt, hidden), createdAt, updatedAt }
  │ 1
  │
  │ N
Task  { _id, owner → User (indexed), title, description,
        priority: low|medium|high|urgent, status: todo|in_progress|done,
        category: work|personal|study|health|finance|other,
        dueDate, completedAt, aiGenerated,
        subtasks: [{ _id, title, done }]   ← embedded
        createdAt, updatedAt }
Indexes: { owner, status, dueDate }, text(title, description)
```

### API summary

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | | Create account |
| POST | `/api/auth/login` | | Log in |
| GET | `/api/auth/me` | 🔒 | Current user |
| GET | `/api/tasks` | 🔒 | List with search, filter, sort, pagination |
| POST | `/api/tasks` | 🔒 | Create |
| GET | `/api/tasks/:id` | 🔒 | Read one |
| PATCH | `/api/tasks/:id` | 🔒 | Update |
| DELETE | `/api/tasks/:id` | 🔒 | Delete |
| GET | `/api/tasks/stats` | 🔒 | Dashboard statistics |
| POST | `/api/ai/describe` | 🔒 | AI description and suggestions |
| POST | `/api/ai/breakdown` | 🔒 | AI subtasks |
| POST | `/api/ai/suggestions` | 🔒 | AI focus recommendations |
| GET | `/api/ai/status` | 🔒 | Active AI provider |

---

## Key technical decisions (short version)

1. **Layered Express API** (routes → validation → auth → controller → model) with **one error format**. Express 5 forwards errors from async handlers, so there is no try/catch boilerplate.
2. **Zod everywhere**: request validation, environment validation, and the AI output contract, so the same library defines every boundary.
3. **Ownership in every query.** Another user's task returns 404, so ids can't be probed. A test covers this.
4. **Embedded subtasks.** They are always loaded with their task and bounded, so embedding gives one read and an atomic update.
5. **AI behind a provider interface.** Claude and the mock share one contract, which makes the app fully usable without a key and makes the vendor easy to swap.
6. **Structured outputs** instead of parsing JSON out of free text.
7. **No client state library.** A custom `useTasks` hook and an auth context are enough at this scale.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full reasoning and the trade-offs (for example, `localStorage` JWT vs httpOnly cookies).

## Deployment (suggested)

- **Database:** MongoDB Atlas (free M0 cluster).
- **API:** Render or Railway, with root `server/`, start `npm start`, and the variables from the table above. Set `NODE_ENV=production` and `CLIENT_ORIGIN=<frontend URL>`.
- **Client:** Vercel or Netlify, with root `client/`, build `npm run build`, output `dist/`, and `VITE_API_URL=<api URL>/api`. Add an SPA rewrite (all routes → `/index.html`).

## Tools and external APIs used

- **Anthropic Claude API** (`@anthropic-ai/sdk`): AI features (optional; a mock is used without a key).
- Libraries: React, React Router, Recharts, react-hot-toast, Vite, Express, Mongoose, Zod, bcryptjs, jsonwebtoken, helmet, cors, express-rate-limit, morgan; mongodb-memory-server and supertest for tests.

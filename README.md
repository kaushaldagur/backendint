# Backend Intern Assignment — Scalable REST API with Auth & RBAC

A REST API with JWT authentication, role-based access control (`user` / `admin`),
and CRUD for a `Task` entity — plus a small vanilla-JS frontend to exercise it.

```
backend-intern-assignment/
├── backend/          # Express + Sequelize API (Node.js)
├── frontend/          # Static HTML/CSS/JS test client (no build step)
├── README.md          # you are here
└── SCALABILITY.md      # scaling notes
```

## Tech stack

| Layer      | Choice                                                              |
|------------|----------------------------------------------------------------------|
| Runtime    | Node.js 18+, Express 4                                               |
| Database   | SQLite by default (zero setup) — switchable to PostgreSQL via `.env` |
| ORM        | Sequelize                                                             |
| Auth       | JWT (access + refresh tokens), bcrypt password hashing               |
| Validation | express-validator                                                     |
| Security   | helmet, cors, express-rate-limit, payload size limits                |
| Docs       | Swagger UI (`/api-docs`) + Postman collection                        |
| Frontend   | Vanilla HTML/CSS/JS (no framework, no build step)                    |

## 1. Backend setup

```bash
cd backend
cp .env.example .env      # defaults work out of the box (SQLite)
npm install
npm run migrate             # creates the schema (users, tasks tables)
npm run seed                 # creates a default admin: admin@example.com / AdminPass123
npm run dev                   # nodemon, or `npm start` for plain node
```

The API starts on **http://localhost:5000**.

- Health check: `GET /health`
- Swagger UI: `GET /api-docs`
- All endpoints are versioned under `/api/v1/...`

### Running the tests

```bash
npm test
```

Runs the Jest + Supertest suite (28 tests) against an isolated in-memory SQLite
database — covers registration/login/refresh, RBAC (`user` vs `admin`), and
task ownership scoping (one user can never read/edit/delete another user's
task, even by guessing the ID).

### Using PostgreSQL instead of SQLite

Edit `.env`:
```
DB_DIALECT=postgres
DB_HOST=localhost
DB_PORT=5432
DB_NAME=backend_intern_db
DB_USER=postgres
DB_PASSWORD=postgres
```
Create the database first (`createdb backend_intern_db`), then run `npm run dev` — Sequelize
will sync the schema automatically on boot.

### Creating an admin user

Self-registration (`POST /auth/register`) always creates a `user`-role account —
this is intentional, so nobody can grant themselves admin rights through the public API.
To get an admin account, either:

- run `npm run seed` (creates `admin@example.com` / `AdminPass123` by default,
  override with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `.env`), or
- promote an existing user directly in the database (`UPDATE users SET role='admin' WHERE email = '...'`).

## 2. Frontend setup

No build tooling required — it's plain HTML/CSS/JS.

```bash
cd frontend
python3 -m http.server 5500
# then open http://localhost:5500
```

(Any static file server works — VS Code's "Live Server" extension, `npx serve`, etc.)

Once open, set the **API base URL** field in the sidebar (defaults to
`http://localhost:5000/api/v1`) and:

1. Register or log in.
2. Land on the protected **Dashboard**, which requires a valid JWT.
3. Create, advance the status of (↻), or delete (✕) tasks.
4. Watch the **Request log** panel on the right — every API call, its status
   code, and timing is recorded there, which is handy for demoing/debugging.

If you see a CORS error, set `CORS_ORIGIN` in the backend `.env` to match the
frontend's origin (e.g. `http://localhost:5500`) and restart the backend.

## 3. API overview

| Method | Endpoint              | Auth        | Description                                |
|--------|------------------------|-------------|----------------------------------------------|
| POST   | `/api/v1/auth/register` | Public      | Create a `user`-role account                |
| POST   | `/api/v1/auth/login`    | Public      | Get access + refresh tokens                 |
| POST   | `/api/v1/auth/refresh`  | Public      | Exchange refresh token for new access token |
| GET    | `/api/v1/auth/me`       | JWT         | Get current user profile                     |
| POST   | `/api/v1/tasks`         | JWT         | Create a task (owned by caller)              |
| GET    | `/api/v1/tasks`         | JWT         | List tasks (own tasks; all tasks for admin) |
| GET    | `/api/v1/tasks/:id`     | JWT         | Get one task                                  |
| PATCH  | `/api/v1/tasks/:id`     | JWT         | Update a task                                 |
| DELETE | `/api/v1/tasks/:id`     | JWT         | Delete a task                                 |
| GET    | `/api/v1/admin/users`   | JWT + admin | List every user in the system                |
| GET    | `/api/v1/admin/tasks`   | JWT + admin | List every task in the system                |

Full request/response schemas: `GET /api-docs` (Swagger) or import
`backend/postman_collection.json` into Postman (the login request auto-populates
the `accessToken`/`refreshToken` collection variables for the rest of the requests).

### Response shape

All responses follow the same envelope:
```json
{ "success": true, "message": "...", "data": { ... } }
```
Errors:
```json
{ "success": false, "message": "...", "details": [ { "field": "email", "message": "..." } ] }
```

## 4. Security practices implemented

- Passwords hashed with **bcrypt** (never stored or returned in plaintext).
- **JWT** access tokens (short-lived, default 1h) + refresh tokens (default 7d), signed
  with separate secrets.
- **Role-based access control** middleware (`authorize('admin')`) — tasks are additionally
  scoped by ownership at the query level, not just the route level, so a `user` can never
  read/edit/delete another user's task even by guessing an ID.
- Self-registration cannot grant `admin` — prevents privilege escalation via the public API.
- Centralized input validation (`express-validator`) on every write endpoint.
- `helmet` for standard security headers, `cors` with a configurable allow-list,
  `express-rate-limit` on all `/api` routes, and a request body size cap.
- Centralized error handler that never leaks stack traces outside `development` mode.

## 5. Project structure (backend)

```
backend/
├── src/
│   ├── config/config.js          # cli-facing config (dev/test/prod), shared by database.js
│   ├── config/database.js        # Sequelize connection (sqlite | postgres)
│   ├── migrations/                # sequelize-cli migrations (source of truth for schema)
│   ├── models/                    # User, Task, associations
│   ├── middleware/                 # auth (JWT), authorize (RBAC), validate, errorHandler
│   ├── validators/                 # express-validator rule sets
│   ├── controllers/                 # auth, task, admin business logic
│   ├── routes/v1/                   # versioned route definitions
│   ├── utils/                       # asyncHandler, ApiError, token helpers, seed script
│   ├── app.js                         # Express app assembly
│   └── server.js                      # DB connect + listen
├── tests/                          # Jest + Supertest (auth, RBAC, task ownership)
├── swagger.json
├── postman_collection.json
├── Dockerfile
└── .env.example
```

New resource types (e.g. "notes", "projects") can be added by dropping in a new
model + controller + `routes/v1/*.routes.js` file and registering it in
`routes/v1/index.js` — nothing else needs to change. New API versions can live
side-by-side under `/api/v2` without touching v1.

Schema changes go through `sequelize-cli` migrations (`npm run migrate` /
`npm run migrate:undo`), not `sequelize.sync()` — reviewable, reversible, and
safe to run against a production database.

See **SCALABILITY.md** for notes on caching, horizontal scaling, and deployment.

## 6. Running with Docker

A `docker-compose.yml` at the repo root spins up Postgres + the API together
(runs migrations automatically on container start):

```bash
docker compose up --build
```

The API will be available on **http://localhost:5000** once the `db` healthcheck
passes and migrations finish. Edit the `backend` service's environment block in
`docker-compose.yml` to change JWT secrets before using this outside local dev.

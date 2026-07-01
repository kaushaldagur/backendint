# Scalability Notes

Short note on how this API would evolve past a single-instance demo deployment.

## Current design choices that already help

- **Stateless auth (JWT)** — no server-side session store, so any instance can
  handle any request. This is what makes horizontal scaling straightforward.
- **Versioned routes** (`/api/v1/...`) — new API versions can be introduced
  without breaking existing clients.
- **Layered structure** (routes → controllers → models) — new entities are
  additive, not invasive; a new module doesn't require touching existing code.
- **ORM (Sequelize)** — the same codebase already runs against SQLite or
  Postgres, and swapping to MySQL or Postgres read replicas is a config change,
  not a rewrite.

## Next steps for a production-scale deployment

**Horizontal scaling & load balancing**
Run multiple stateless instances of the API (containers behind a load balancer,
e.g. Nginx, an ALB, or a Kubernetes Service). Because auth is JWT-based, no
sticky sessions are required — any instance can serve any request.

**Database**
- Move from SQLite (single-file, fine for dev) to managed Postgres.
- Add read replicas for read-heavy endpoints (`GET /tasks`, `GET /admin/*`) once
  read traffic outpaces a single primary.
- Add proper indexes (`ownerId`, `status`, `email` — already unique-indexed) as
  data volume grows, and paginate every list endpoint (already implemented for
  `/tasks`).
- Replace `sequelize.sync()` with real migrations (`sequelize-cli`) so schema
  changes are reviewable and reversible in production.

**Caching**
Introduce Redis for:
- Caching hot read paths (e.g. a user's task list) with short TTLs and
  invalidation on writes.
- Storing refresh-token denylists (for logout / token revocation) instead of
  relying purely on token expiry.
- Rate limiting shared across multiple instances (the current `express-rate-limit`
  is in-memory per-instance; a Redis store makes it accurate across a fleet).

**Background work**
Move anything non-critical-path (emails, notifications, audit logging) onto a
queue (BullMQ/Redis or SQS) so API response times stay fast under load.

**Service decomposition**
At larger scale, split by bounded context — e.g. an Auth/Users service and a
Tasks service — communicating over REST/gRPC or events. The current modular
structure (separate controllers/routes per resource) makes this split
mechanical rather than a rewrite.

**Observability**
Structured logging (already have `morgan`; would add JSON logs + a log
aggregator), metrics (Prometheus/Grafana), and distributed tracing
(OpenTelemetry) once there's more than one service in the request path.

**Deployment**
Containerize with Docker, deploy via Kubernetes or a managed container platform
(ECS/Cloud Run), with health checks against `GET /health`, rolling deploys, and
horizontal pod autoscaling based on CPU/RPS.

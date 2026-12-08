# OpsPulse — live incident command

Real-time incident & service-health tracker.

- **Backend:** Java 17, Spring Boot 3, JPA/Hibernate, MySQL 8, STOMP WebSocket
- **Frontend:** React 18 + Vite, live updates over WebSocket
- **Run:** Docker (MySQL → backend → frontend)

## Backend logic

| Rule | Behaviour |
|------|-----------|
| State machine | `OPEN → ACKNOWLEDGED → INVESTIGATING → MITIGATED → RESOLVED` (+ reopen). Illegal jumps return `409`. |
| SLA per severity | SEV1 ack 5m / resolve 1h · SEV2 15m / 4h · SEV3 1h / 24h · SEV4 4h / 3d |
| Auto-escalation | A scheduler (every 30 s) bumps any incident still `OPEN` past its ack window one severity level and restarts the clock; logged on the timeline as `opspulse-bot`. |
| Resolve rule | A resolution note is mandatory. |
| Ownership | Whoever acknowledges an unassigned incident becomes its owner. |
| Metrics | MTTA / MTTR (30d), SLA breaches, per-service worst severity. |
| Real time | Broadcasts happen **after the DB commit**, to `/topic/incidents` and `/topic/stats`. |

## REST API (`/api`)

```
GET  /incidents?status=&severity=&service=&q=
GET  /incidents/{id}
POST /incidents                     {title, description, service, severity, reporter}
POST /incidents/{id}/status         {status, note, author}
POST /incidents/{id}/comments       {message, author}
PUT  /incidents/{id}/assignee       {assignee, author}
GET  /stats        GET /services
WS   ws://host/ws  (STOMP; subscribe /topic/incidents, /topic/stats)
```

## Run with Docker

Put `docker-compose.yml`, `opspulse-backend/` and `opspulse-frontend/` side by side, then:

```bash
docker compose up --build
```

Open http://localhost:3000 (API: http://localhost:8080/api/incidents).

### Step by step (MySQL → backend → frontend)

```bash
docker network create opspulse-net

# 1. MySQL
docker run -d --name opspulse-mysql --network opspulse-net \
  -e MYSQL_ROOT_PASSWORD=rootpass -e MYSQL_DATABASE=opspulse \
  -e MYSQL_USER=opspulse -e MYSQL_PASSWORD=opspulse \
  -p 3307:3306 -v opspulse_mysql:/var/lib/mysql mysql:8.4

# wait until healthy
docker exec opspulse-mysql mysqladmin ping -h 127.0.0.1 -uroot -prootpass

# 2. Backend
docker build -t opspulse-backend ./opspulse-backend
docker run -d --name opspulse-backend --network opspulse-net -p 8080:8080 \
  -e DB_HOST=opspulse-mysql -e DB_NAME=opspulse -e DB_USER=opspulse -e DB_PASSWORD=opspulse \
  opspulse-backend

# 3. Frontend (nginx proxies /api and /ws to the backend container)
docker build -t opspulse-frontend ./opspulse-frontend
docker run -d --name opspulse-frontend --network opspulse-net -p 3000:80 \
  -e BACKEND_URL=http://opspulse-backend:8080 opspulse-frontend
```

Stop / reset: `docker compose down` (keep data) · `docker compose down -v` (wipe the database).

## Run without Docker (dev)

```bash
# backend (needs a local MySQL; defaults: opspulse/opspulse on localhost:3306)
cd opspulse-backend && mvn spring-boot:run
# frontend (proxies /api and /ws to localhost:8080)
cd opspulse-frontend && npm install && npm run dev      # http://localhost:5173
```

## Try the real-time behaviour

1. Open the app in two browser windows.
2. In one, report an incident or acknowledge one — the other updates instantly.
3. Leave an `OPEN` incident alone: after its ack window it auto-escalates and a toast appears. The seed data does this within the first few minutes (set `ESCALATION_CHECK_MS=5000` to see it faster).

## Environment variables

### Backend (Spring Boot)

All variables are optional because each has a default. The defaults point at `localhost`, so inside Docker you must set `DB_HOST`.

| Variable | Default | Description |
|---|---|---|
| `DB_HOST` | `localhost` | MySQL hostname. In Docker, use the MySQL container or service name. |
| `DB_PORT` | `3306` | MySQL port (inside the Docker network). |
| `DB_NAME` | `opspulse` | Database name. Created automatically if it doesn't exist. |
| `DB_USER` | `opspulse` | MySQL username. |
| `DB_PASSWORD` | `opspulse` | MySQL password. |
| `APP_SEED` | `true` | Load demo incidents when the database is empty. Set `false` for a clean start. |
| `ESCALATION_CHECK_MS` | `30000` | How often (ms) the SLA auto-escalation check runs. |

Example:

```bash
docker run -d --name opspulse-backend --network opspulse-net -p 8080:8080 \
  -e DB_HOST=opspulse-mysql \
  -e DB_NAME=opspulse -e DB_USER=opspulse -e DB_PASSWORD=opspulse \
  opspulse-backend:v1
```

### Frontend (React + nginx)

| Variable | Default | Description |
|---|---|---|
| `BACKEND_URL` | `http://backend:8080` | Where nginx proxies `/api` and `/ws`. Must be the backend container name. |

Example:

```bash
docker run -d --name opspulse-frontend --network opspulse-net -p 3000:80 \
  -e BACKEND_URL=http://opspulse-backend:8080 \
  opspulse-frontend:v1
```

For local development (`npm run dev`), the optional `VITE_BACKEND` variable sets the proxy target. It defaults to `http://localhost:8080`.

### MySQL container

| Variable | Value used | Description |
|---|---|---|
| `MYSQL_ROOT_PASSWORD` | `rootpass` | Root password (required by the image). |
| `MYSQL_DATABASE` | `opspulse` | Database created on first start. |
| `MYSQL_USER` | `opspulse` | Application user. |
| `MYSQL_PASSWORD` | `opspulse` | Application user's password. |

The `MYSQL_*` values must match the backend's `DB_*` values.

### Troubleshooting

- **Backend can't connect to MySQL:** check that `DB_HOST` is the MySQL container name and that both containers are on the same Docker network. Start MySQL first and wait until it's ready.
- **Frontend shows "Could not reach the API":** check that `BACKEND_URL` matches the backend container name.

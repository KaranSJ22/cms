# CanteenMitra - Canteen Management System for ISRO

CanteenMitra is a canteen management system designed for ISRO centers. It provides advance meal pre-booking, multi-tiered customer pricing, menu planning, wallet management, official catering workflows, and paperless counter operations via RFID kiosks.

---

## Architecture and Container Setup

The entire central application runs in isolated Docker containers:

- **Frontend Container (`cms_frontend`):** React 19 SPA served via Nginx on port 80.
- **Backend Container (`cms_backend`):** Node.js Express 5 application running on port 8080 under PM2.
- **Database Container (`cms_db`):** MySQL 8.0 server (container port 3306, mapped to host `${MYSQL_PORT:-3307}`), automatically migrated and seeded by the `cms_init_db` container on first startup.

---

## Tech Stack

| Component | Technology | Version | Description |
| :--- | :--- | :--- | :--- |
| **Frontend** | React | 19.2.8 | Single Page Application built with Vite 8, TailwindCSS 4, and Recharts 3 |
| **Routing** | React Router DOM | 7.18.2 | Declarative client-side routing with role-based route guards |
| **Backend** | Express.js | 5.2.1 | REST API framework running on Node.js 18+ (ESM) |
| **Database** | MySQL | 8.0 | InnoDB storage engine with strict stored procedure boundary (`database_sybase/` holds partial ASE 16 port) |
| **Database Driver** | mysql2/promise | 3.22.5 | Connection pool (`DB_CONNECTION_LIMIT=25`) with parameterized stored procedure execution |
| **Validation** | Zod | 4.4.3 | Type-safe runtime schema validation for request payloads |
| **Authentication** | JWT & bcrypt | 9.0.3 / 6.0.0 | Stateless Bearer token verification and password hashing |
| **Logging** | Pino & rfs | 10.3.1 / 3.2.10 | Structured JSON logging with daily gzip log rotation (`LOG_DIR`) |
| **API Docs** | Swagger / OpenAPI | 5.0.1 / 6.3.0 | Interactive API documentation rendered at `/api-docs` |
| **Kiosk Subsystem**| Python & SQLite | 3.10+ / 11.8.1 | Raspberry Pi 5 RFID hardware daemon and offline edge agent |
| **DevOps** | Docker Compose | 24+ / v2+ | Multi-container stack running on Rocky Linux 9 base images |

---

## Quickstart: Run Project on Docker

### Prerequisites
- Docker Engine 24.0+
- Docker Compose v2.0+
- Git

### 1. Clone the Repository
```bash
git clone https://github.com/KaranSJ22/cms.git
cd cms
```

### 2. Start the Stack
Run the following command to build and launch all containers:
```bash
docker compose up -d --build
```

The database container will initialize, execute all schema migrations, create stored procedures, register scheduled events, and insert seed data automatically.

### 3. Application Access Points

| Service              | URL                        | Details                                 |
| :------------------- | :------------------------- | :-------------------------------------- |
| **Frontend Web App** | http://localhost           | Main user and administrative portal     |
| **Backend Health**   | http://localhost/health    | Service uptime probe                    |
| **Database Health**  | http://localhost/health/db | Live database connectivity verification |
| **Swagger API Docs** | http://localhost/api-docs  | Interactive OpenAPI documentation       |
| **MySQL Server**     | `localhost:3307` (`${MYSQL_PORT:-3307}`) | DB: `CMS_DB` / User: `root` / Pass: `RootPassword@123` |

### 4. Default Test Credentials
All test accounts are pre-configured with the default password: **`admin123`**

| Role                     | Username | Password   | Purpose                                                 |
| :----------------------- | :------- | :--------- | :------------------------------------------------------ |
| **System Administrator** | `admin`  | `admin123` | Center, canteen, role, and kiosk device administration  |
| **Canteen Manager**      | `mgr1`   | `admin123` | Menu planning, tariffs, day slots, and wallet top-ups   |
| **Permanent Employee**   | `perm1`  | `admin123` | Advance meal pre-booking and official catering requests |

### 5. Stopping the Stack
To stop all running containers:
```bash
docker compose down
```

To stop containers and remove persistent database volumes:
```bash
docker compose down -v
```

---

## Documentation Links

Complete project documentation is available in the repository:

- [System Architecture Overview](architecture/system-overview.md) - End-to-end system topology, sequence diagrams, and module responsibilities.
- [Backend Architecture Specification](architecture/backend-architecture.md) - Deep dive into backend layers, middleware pipeline, 18 modules, and database gateway.
- [Frontend Architecture Specification](architecture/frontend-architecture.md) - Feature-driven React architecture, route configurations, and state handling.
- [REST API Reference](api/api-reference.md) - Endpoint inventory, auth/RBAC guards, headers, and standard response envelopes.
- [Database Architecture](DATABASE_ARCHITECTURE.md) - Database schema organization, 47 normalized tables, stored procedures, and execution order.
- [Database Schema Overview](database/schema-overview.md) - Domain-by-domain schema breakdown, ER diagram, and concurrency patterns.
- [Database Tables Reference](database/tables.md) & [Stored Procedures Reference](database/stored-procedures.md) - Column-level schemas and procedure signatures.
- [Developer Setup Guide](development/setup.md) & [Coding Standards](development/coding-standards.md) - Local dev setup, testing, and repository conventions.
- [Business Workflows](workflows/business-workflows.md) - End-to-end developer trace from UI routes to stored procedures.
- [Docker Deployment Guide](../DOCKER.md) - Detailed container instructions, production PM2 setup, and troubleshooting.
- [Offline Kiosk Architecture Plan](../kiosk/offline_kiosk_architecture_plan.md) - Edge kiosk hardware driver, local SQLite cache, and outbox sync engine.

---

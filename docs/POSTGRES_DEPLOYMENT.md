# Production deployment: Vercel, Render, and Neon

The Spring Boot production profile uses Neon PostgreSQL in schema `portal`.
Local development remains on the existing file-based H2 configuration.
Flask is optional and is not part of the Vercel frontend deployment.

## Backend provider comparison

Provider details below were checked against their published pricing and free
tier documentation on 2026-11-01.

| Provider | Free Docker/runtime offer | Important limitations |
|---|---|---|
| Render | Free Docker web services; the existing `render.yaml` already describes this service. | Spins down after 15 minutes without traffic, takes about a minute to wake, has an ephemeral filesystem, and gets 750 free instance hours per workspace per month. Render says free instances are for testing and hobby projects, not production applications. |
| Northflank | Up to $20/month of included cloud resources and always-on services. | Usage is metered; usage beyond the included allowance can cost money. Do not proceed if signup or deployment requires billing or a payment method. |
| Railway | Free plan includes $1/month of resource usage, with a 0.5 GB RAM per-service limit. | Usage beyond the small allowance is billable; a continuously running Java service may exceed it. |
| Koyeb | Published pricing is usage-based; it does not list a perpetual free compute plan. | Not a no-cost option for a continuously hosted service. |
| Google Cloud Run | Has a recurring usage-based free allowance. | Deployment requires billing to be enabled, so it does not meet the no-billing requirement. |

Render is selected for this no-cost setup because this repository already has a
Docker-based Render Blueprint, and its free service can use Neon for persistent
data without attaching a paid disk or database. This is suitable for a hobby or
evaluation deployment, not an always-on production SLA: expect cold starts and
possible free-tier suspension. Never upgrade or add payment details to avoid
those limitations without explicit approval.

## Verify Neon before deployment or migration

Use the Neon Console for project `smart-citizen-db`, branch `production`, and
the database selected for the application (expected to be `neondb`). Open the
branch's SQL Editor and run these read-only checks before enabling a deployment
that runs Flyway:

```sql
SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_namespace
    WHERE nspname = 'portal'
) AS portal_schema_exists;

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'portal'
ORDER BY table_name;

SELECT to_regclass('portal.flyway_schema_history') IS NOT NULL
    AS flyway_history_exists;
```

The application tables defined by
`springboot-app/src/main/resources/db/migration/V1__create_portal_schema.sql`
are `users`, `complaints`, `complaint_audit_logs`, and
`officer_notifications`. The migration creates those tables, not the schema.
Production configuration keeps `spring.flyway.create-schemas=false`; it will
not create or drop schemas.

Do not deploy with Flyway enabled until you have checked the results:

- If `portal` does not exist, stop. Have the database owner review and create
  the schema before deployment; do not make the application create it.
- If any application tables or Flyway history already exist, reconcile them
  with the migration state before running Flyway. Do not baseline, repair, or
  migrate an existing schema based only on the table names.
- If `portal` exists and has no application tables or Flyway history, the V1
  migration can create the tables after you approve deployment.

The checks reveal schema and table names only; do not paste connection strings,
passwords, query results containing complaint/user records, or secrets into
chat. The V1 migration is additive, but its first run still changes the
database, so get approval before that deployment.

The single database account configured for Spring is also used by Flyway. It
must be able to connect to the selected database and create/use tables in
`portal`; set its password only in the hosting provider's secret environment
variable UI. If the schema already exists, confirm the account has the needed
permissions as its owner. No database password belongs in a JDBC URL, source
file, command history, or Vercel variable.

The previous deployment notes flag a Neon password as exposed. Confirm that
credential has been rotated in Neon before configuring the service; never
reuse it or share the replacement outside the provider's secret settings.

## Render environment

`render.yaml` builds `springboot-app/Dockerfile`, selects the `production`
profile, binds to Render's assigned `PORT`, checks `/actuator/health`, and
allows the deployed Vercel origin. Configure the following values in the
Render service's environment settings:

| Variable | Value or purpose |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `production` |
| `DB_URL` | `jdbc:postgresql://<Neon-host>:5432/neondb?sslmode=require`; use the Neon **Connect** dialog and never include a password |
| `DB_USERNAME` | The single Neon account used by both Spring and Flyway |
| `DB_PASSWORD` | That account's password; enter only in Render's secret environment-variable UI |
| `SPRING_FLYWAY_URL` | Optional direct (non-pooled) Neon JDBC URL for migrations. If omitted, `DB_URL` is used. It must connect to the same database/branch. |
| `SPRING_FLYWAY_ENABLED` | `true` only after the Neon preflight above and approval to run V1 |
| `APP_CORS_ALLOWED_ORIGINS` | `https://citizen-complaint-portal-kfnfo1092-bhuvaneswariandra.vercel.app` |
| `JWT_SECRET` | Use a randomly generated secret of at least 32 bytes; keep it stable across redeployments |
| `ADMIN_PROVISION_KEY` | Use a separate randomly generated secret for initial administrator/officer provisioning |
| `DEMO_ACCOUNTS_ENABLED` | `false` |
| `JAVA_OPTS` | Blueprint default: `-XX:MaxRAMPercentage=65 -XX:+UseSerialGC` |

`SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, and
`SPRING_DATASOURCE_PASSWORD` are accepted as datasource aliases when using
another host. Flyway derives its username and password directly from the
resolved Spring datasource values, so the two components cannot be configured
with separate credentials. `SPRING_FLYWAY_URL` only permits a different
connection endpoint; it does not select different credentials.

Neon's **Connect** dialog provides both pooled and direct endpoints. A pooled
endpoint is suitable for the application runtime. Use the direct endpoint for
Flyway if migrations encounter pooler/session-state errors. The URL must use
TLS (`sslmode=require`); the production profile also requires TLS for Flyway.
See [Neon's connection pooling documentation](https://neon.com/docs/connect/connection-pooling).

Render provides an ephemeral filesystem, so application state must stay in
Neon. Its free service may sleep and restart; do not store uploaded files or
database state on the container filesystem. The `PORT` environment variable
overrides the local default, and the production profile binds to `0.0.0.0`.

## Vercel frontend

In the Vercel project, use `frontend/` as the project root, the Vite framework
preset, and `dist` as the build output directory. Set `VITE_API_BASE_URL` for
the Production environment to the actual HTTPS origin assigned to the Render
service (for example, `https://<service-name>.onrender.com`) and redeploy the
frontend. Do not include `/api` or a trailing slash.

`VITE_API_BASE_URL` is public browser configuration. Never put a database
connection string, database password, JWT secret, or provisioning key in any
`VITE_*` variable. The backend CORS origin must exactly match the Vercel
frontend origin, without a trailing slash. Add other approved frontend origins
as a comma-separated list in `APP_CORS_ALLOWED_ORIGINS`.

`frontend/vercel.json` rewrites client-side routes to `index.html`; no API
rewrite is configured because browser requests go directly to the Spring API.

## Optional Flask service

Flask remains in local Compose and is not included in the first-release Render
Blueprint. If it is deployed separately later, it uses its own `flask_app`
schema and the following environment variables:

| Variable | Value or purpose |
|---|---|
| `APP_ENV` | `production` |
| `DATABASE_URL` | PostgreSQL DSN for Flask |
| `DATABASE_MIGRATION_URL` | Optional migration DSN |
| `DATABASE_SCHEMA` | `flask_app` |
| `JWT_SECRET` | The same stable value configured on Spring, only if shared JWT validation is required |
| `FRONTEND_ORIGIN` | Exact public frontend origin |
| `PORT` | Supplied by the host |

Flask is not called by the current React frontend, so no Flask URL is needed
in Vercel.

## Local Compose

Compose continues to use the existing named H2 and SQLite volumes. Set
`JWT_SECRET` in the local shell or an untracked `.env` file; Compose passes the
same value to Spring and Flask. No production PostgreSQL URL or credentials are
needed for local Compose.

No local H2 or SQLite data is copied, reset, or deleted by this configuration.

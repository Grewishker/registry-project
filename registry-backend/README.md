# Registry — Backend (Phases 1a + 1b + 1c, complete)

Django + DRF backend for the office File & Letter Management System.

- **1a — Foundation:** `core`, `accounts`, `rbac`, `departments` — auth,
  roles/permissions, department → cabinet → category structure.
- **1b — The real work:** `filing` (File Records, physical File
  Movements), `correspondence` (incoming/outgoing letters, attachments +
  scan handling, mandatory-comment status workflow, overdue tracking),
  `letter_templates` (reusable letter formats + 4 demo templates).
- **1c — Platform plumbing:** `audit` (generic, signal-based logging
  across every tracked model), `notifications` (generic, reused by future
  modules too).

The React frontend lives in the sibling `registry-frontend/` folder at the
root of this zip.

## 1. Setup

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate

pip install -r requirements.txt

cp .env.example .env
# then edit .env: set DJANGO_SECRET_KEY and DATABASE_URL for your local Postgres
```

Create the database in Postgres first, e.g.:

```sql
CREATE DATABASE registry_db;
CREATE USER registry_user WITH PASSWORD 'registry_pass';
GRANT ALL PRIVILEGES ON DATABASE registry_db TO registry_user;
```

(You can also leave `DATABASE_URL` unset in `.env` for a quick local test —
`settings.py` falls back to SQLite automatically. Switch to Postgres before
building Phase 1b, since file/letter search relies on Postgres features.)

## 2. Migrate and seed

Run these **in order** — `seed_departments` needs `rbac`'s tables to exist,
and both need the schema migrated first:

```bash
python manage.py makemigrations
python manage.py migrate

# Seed the 3 department-level roles + full permission matrix
python manage.py seed_rbac

# Create a demo department ("Registry Office", code REG) with the
# approved starter Cabinets/Categories
python manage.py seed_departments --code REG --name "Registry Office"

# Create your own Super Admin login
python manage.py createsuperuser
```

To onboard a **second department** later with the same starter structure,
just run `seed_departments` again with different `--code`/`--name` values,
or do it from the Django admin / future "New Department" wizard in the UI.

## 3. Run it

```bash
python manage.py runserver
```

- API root: `http://localhost:8000/api/`
- Django admin: `http://localhost:8000/admin/`
- Login: `POST /api/auth/login/` with `{ "email": ..., "password": ... }`
  → returns `{ access, refresh, user }`
- Current user: `GET /api/auth/me/` (Bearer token)
- Departments: `GET /api/departments/departments/`
- Cabinets (with nested categories): `GET /api/departments/cabinets/`
- Roles/permissions catalog: `GET /api/rbac/roles/`, `GET /api/rbac/permissions/`
- Assign a role: `POST /api/rbac/assignments/` with `{ user, department, role }`

## 4. Assigning your first Dept Head / Secretary / Staff

After `createsuperuser`, log into `/admin/` and:

1. Create the office's staff as `User` records (Accounts → Users).
2. Go to **Roles & Permissions → User department roles**, and assign each
   person a `Role` (`DEPT_HEAD` / `SECRETARY` / `STAFF`) within the
   `Registry Office` department (or via `POST /api/rbac/assignments/`
   once you have the frontend).

Super Admin itself is **not** a `Role` row — it's `User.is_superuser=True`,
set via `createsuperuser` or the admin checkbox. It bypasses all
department-scoped checks everywhere in the system.

## 5. Why the code is organized this way

- **`apps/core`** — abstract base models (`TimeStampedModel`,
  `SoftDeleteModel`) used by every domain app. Registry data is never hard
  -deleted; `deleted_at` is set instead, so nothing is lost by mistake.
- **`apps/accounts`** — the custom `User` (email login, UUID primary key).
  Deliberately knows nothing about roles — that lives in `rbac`, because a
  person's role differs per department.
- **`apps/rbac`** — `Role`, `Permission`, `RolePermission` (data-driven, not
  hardcoded if/else), and `UserDepartmentRole` (the actual "who has what
  role, where" assignment). Adding a 5th role later needs zero code
  changes.
- **`apps/departments`** — `Department` (self-referencing for org
  hierarchy), `Cabinet`, `Category` (self-referencing for sub-categories).
  This is the classification skeleton that `FileRecord` (Phase 1b) hangs
  off.

This seam is also where **future modules** (Daily Tasks & Reminders, Leave
Management, etc.) plug in later — they'll depend on `accounts`, `rbac`, and
`departments` too, and never need to touch `filing`/`correspondence` at
all.

## 6. Deploying to Vercel

For the hosted setup, set the Vercel project Root Directory to
`registry-backend`, configure Neon and private Vercel Blob environment
variables, then follow the repository's
[Vercel deployment guide](../VERCEL-DEPLOYMENT.md) to initialize the
database and create the first administrator.

Vercel selects the project's ASGI entry point (`config/asgi.py`) because
both ASGI and WSGI applications are configured. Vercel Functions do not
have durable local media storage. Set `VERCEL_BLOB_STORAGE=True` for
deployed environments; keep the default filesystem storage for local
development.

## 7. Other hosting options

- Web service: `gunicorn config.wsgi` , build command
  `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`
- Attach a managed Postgres instance — Render injects `DATABASE_URL`
  automatically, already read by `settings.py`.
- Set `DEBUG=False`, a real `DJANGO_SECRET_KEY`, and your real
  `ALLOWED_HOSTS` / `CORS_ALLOWED_ORIGINS` as Render environment variables.
- Media storage: fine on Render's disk for early testing; move to S3/
  Cloudinary before this holds real, permanent office records (see the
  design doc §11).

Render remains an option, but its storage setup is not covered by the
Vercel deployment guide.

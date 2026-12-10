# Registry — Office File & Letter Management System

A complete, standalone office filing and correspondence system: physical
Cabinet → Category → File → Correspondence workflow, digitized, with RBAC,
mandatory-comment status tracking, overdue/SLA flagging, letter templates,
and full audit logging — built to grow into a wider office platform
(Daily Tasks & Reminders, Leave Management, etc. can plug into the same
users/departments/notifications infrastructure later).

## What's in this zip

```
registry-project/
├── DESIGN-DOCUMENTATION.md   ← Full system design: ERD, workflows, RBAC matrix, architecture
├── registry-backend/         ← Django + DRF API (see its README for setup)
└── registry-frontend/        ← React + TypeScript + Tailwind UI (see its README for setup)
```

Read `DESIGN-DOCUMENTATION.md` first if you want the "why" behind the
structure before diving into either README's setup steps.

## Quick start (both halves, local dev)

**1. Backend:**
```bash
cd registry-backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then set DJANGO_SECRET_KEY and DATABASE_URL
python manage.py makemigrations
python manage.py migrate
python manage.py seed_all              # roles + demo department/cabinets + demo templates
python manage.py createsuperuser
python manage.py runserver
```

**2. Frontend (separate terminal):**
```bash
cd registry-frontend
npm install
cp .env.example .env   # defaults to http://localhost:8000/api
npm run dev
```

**3. Log in** at `http://localhost:5173` with the Super Admin account you
created, then use **Users & Roles** to add your office's actual staff and
assign them Dept Head / Secretary / Staff roles in the seeded "Registry
Office" department (rename it, or add more departments, anytime).

## Build status

| Phase | Contents | Status |
|---|---|---|
| 1a | Foundation — accounts, RBAC, departments | ✅ Complete |
| 1b | The real work — filing, correspondence, letter templates | ✅ Complete |
| 1c | Platform plumbing — audit log, notifications | ✅ Complete |
| 2 | React frontend — every page listed in `registry-frontend/README.md` | ✅ Complete |
| 3 | Production deployment polish (S3 media, Render config, holiday-aware SLA, OCR, printable QR labels) | Not started — flagged as future work in both READMEs, by design |

## Important: this was built without live execution

Neither half of this project could be installed/run in the sandbox that
built it — no internet access to `pip install` or `npm install`. The code
was written directly, syntax-checked (every Python file compiles cleanly;
the full TypeScript source passed an offline compiler check with no
structural errors), but **has not been run end-to-end**. Please work
through the Quick Start above and report back anything that breaks —
that's the natural next step, and fixing real issues you hit will be
faster and more useful than any more static checking I can do without
network access.

## Where to go next

- Replace the 4 demo letter templates with your office's real ones
  (Templates page, or `apps/letter_templates/management/commands/seed_templates.py`)
- Add your real departments if this grows beyond one office
- When you're ready for Phase 3 items (OCR, QR labels, S3 media), just
  ask — the architecture already reserves space for all three so they're
  additive, not restructuring work

# Registry — Frontend

React + TypeScript (Vite) + Tailwind frontend for the office File & Letter
Management System. Built on your existing component library (Buttons,
Modal, InputField, SelectField, StatCard, Table, TableFilters,
TextAreaField), restyled with UEW brand colors (`#2B2B8F` primary,
`#CC0000` accent), and a fresh `ProtectedRoute` written for this system's
own role set (Super Admin / Dept Head / Secretary / Staff) rather than the
schools-platform one it was originally built for.

## 1. Setup

```bash
npm install
cp .env.example .env
# edit .env if your backend isn't at http://localhost:8000/api

npm run dev
```

Make sure the backend (`registry-backend/`) is running first — see its
own README for `migrate` / `seed_all` / `createsuperuser` steps. Log in
with the Super Admin account you create there.

## 2. What's built

| Page | Route | Notes |
|---|---|---|
| Login | `/login` | JWT auth, auto-refresh handled by the axios interceptor |
| Dashboard | `/dashboard` | StatCards (files, pending, overdue, due today), status breakdown, "assigned to me" |
| Cabinets & Categories | `/cabinets` | Browse the classification tree per department; create/delete for Dept Head/Super Admin |
| File Records | `/files` | List + create File Records directly |
| File Detail | `/files/:id` | File info, its correspondence, physical movement log |
| Log Incoming Letter | `/incoming/new` | The 5-step wizard: basics → classify → scan → route → confirm |
| Compose Outgoing Letter | `/outgoing/new` | Template picker + placeholder fill + preview, or freeform |
| Correspondence Detail | `/correspondence/:id` | Attachments (upload/download), status timeline, the mandatory-comment status-change form |
| Search | `/search` | Cross-cutting search over Files and Correspondence |
| Letter Templates | `/templates` | View for everyone; create/edit for Dept Head/Super Admin |
| Users & Roles | `/users` | Create users (Super Admin), assign department roles (Dept Head/Super Admin) |
| Audit Log | `/audit-log` | Read-only trail, Dept Head/Super Admin only |

## 3. Known simplifications (flagged, not hidden)

Being upfront about where this scaffold is intentionally lighter than a
finished product, so nothing surprises you later:

- **Client-side role checks are a UX convenience, not the security
  boundary.** The backend enforces the real permission matrix regardless
  of what the sidebar shows — a Staff user hitting a Secretary-only API
  endpoint directly gets a 403 from Django either way.
- **The Incoming Wizard's "existing file" search** is a plain dropdown
  today, not a live-search-as-you-type — fine for a department with
  dozens of files, worth upgrading to a searchable async endpoint once a
  department has hundreds.
- **No OCR / full-text search yet** — matches the agreed roadmap
  (`Attachment.ocr_text` is already reserved server-side for this).
- **No printable QR labels yet** — approved as a future phase, not built
  in this pass.
- **The user list used for "assign to" dropdowns** pulls ALL users, not
  filtered to the relevant department yet — harmless at small scale, but
  worth tightening once there are multiple departments with many staff.

None of these block real day-to-day use — they're the honest list of
"good enough for Phase 2, worth revisiting later."

## 4. Deploying alongside the backend

- Build: `npm run build` → static files in `dist/`
- Serve `dist/` from any static host, or point Render's static site
  service at this repo with build command `npm run build` and publish
  directory `dist`
- Set `VITE_API_BASE_URL` to your deployed backend's `/api` URL before
  building (Vite bakes env vars in at build time, not runtime)

## 5. A note on this delivery

Like the backend, this was written directly without a live `npm install`
in this sandbox (no internet access here to fetch packages). The full
`src/` was run through TypeScript's compiler in a best-effort offline
check and came back with no structural errors. Please run `npm install &&
npm run dev` and flag anything that doesn't work — happy to fix
immediately.

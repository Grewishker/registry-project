# Registry — Office File & Letter Management System
### System Design Documentation v1.0

---

## 1. Executive Summary

Registry digitizes the office's paper-based correspondence and filing workflow without forcing the secretary to think differently about her job. The physical metaphors stay: **Cabinet → Category → File → Letter**. What changes is that every letter is scanned, every status is trackable, every file can be found in seconds, and nothing gets lost.

It is built as **Module 1** of a larger internal platform. Departments, Users, Roles, and Audit Logs are designed as shared "core" infrastructure so that future modules (Daily Tasks & Reminders, Leave Management, Asset Register, etc.) can be added later **without re-architecting** — they'll just be new Django apps plugging into the same users, departments, and permission system.

**Confirmed decisions from our discussion:**
| Decision | Choice |
|---|---|
| Deployment shape | Standalone new app (not bolted onto the existing schools platform) |
| Physical tracking | Yes — shelf/cabinet/drawer location tracked alongside the digital scan |
| Initial scale | Multi-department from day one |
| Roles | Super Admin, Department Head, Secretary, Staff |
| Search | Metadata search now; architecture reserved for OCR full-text search later |
| Reference numbers | Auto-generated, but editable (to match existing paper conventions where needed) |

---

## 2. Design Principles

1. **Mirror the real workflow.** The digital wizard follows the exact physical steps: receive → date-stamp/sign → scan → classify → file → track status.
2. **Department-scoped, platform-wide.** Every Cabinet, Category, and File belongs to a Department, but Super Admin sees across all of them. Adding a new department is a form, not a deployment.
3. **Nothing is ever silently lost.** Soft-deletes only. Every status change, upload, and reassignment is logged with who/when/why.
4. **Built to grow.** Roles/Permissions are modeled generically (not hardcoded if/else) so new roles or finer-grained permissions can be added later. Core models (User, Department, Notification, AuditLog) are reused by future modules.
5. **Secretary-first UX.** The primary user is not a power-user. Wizards, sensible defaults, autocomplete on categories, and a dashboard that answers "what needs my attention today?" come before anything clever.

---

## 3. Glossary (Physical → Digital Mapping)

| Physical world | Digital equivalent |
|---|---|
| Filing cabinet in the records room | **Cabinet** — a top-level container, belongs to a Department |
| Drawer / classification tab | **Category** (supports sub-categories, e.g. *Finance → Payroll → 2026*) |
| The actual manila folder/dossier | **File Record** — has a File Number, status, physical shelf location |
| A single letter/memo inside the folder | **Correspondence** — the incoming or outgoing item itself |
| The scanned page(s) | **Attachment** — the PDF/image evidence of the correspondence |
| Registry officer walking a file to another office | **File Movement** — logged transfer with sender, receiver, reason |
| Pre-printed letterhead form | **Letter Template** — reusable structure for outgoing letters |
| The minute sheet stapled to a file | **Status History** — timestamped comments as the correspondence is actioned |

---

## 4. Roles & Permission Matrix

Roles are assigned **per department** via a `UserDepartmentRole` join — so one person can be a Secretary in the Registry and a Staff member in Academic Affairs, for example.

| Capability | Super Admin | Dept. Head | Secretary | Staff |
|---|:---:|:---:|:---:|:---:|
| Manage departments, cabinets, categories | ✅ (all depts) | ✅ (own dept only) | ❌ | ❌ |
| Log incoming letters (wizard) | ✅ | ✅ | ✅ | ❌ |
| Compose/send outgoing letters | ✅ | ✅ | ✅ | ❌ |
| Create/edit letter templates | ✅ | ✅ | View/use only | ❌ |
| Update correspondence status + comment | ✅ | ✅ | ✅ | ✅ (assigned items only) |
| View all files in own department | ✅ | ✅ | ✅ | ❌ |
| View only files assigned to them | — | — | — | ✅ |
| View confidential files | ✅ | ✅ (own dept) | Only if explicitly granted | ❌ |
| Move a physical file / log movement | ✅ | ✅ | ✅ | ✅ (own custody only) |
| Manage users & role assignments | ✅ | ✅ (own dept staff only) | ❌ | ❌ |
| View audit logs | ✅ (all) | ✅ (own dept) | ❌ | ❌ |
| Cross-department reporting | ✅ | ❌ | ❌ | ❌ |

> Underlying implementation: `Role` + `Permission` + `RolePermission` tables (not hardcoded), so you can later add a role like "Records Auditor" or split "Secretary" into "Senior/Junior Secretary" without a code migration — just data.

---

## 5. Entity Relationship Diagram

```mermaid
erDiagram
    DEPARTMENT ||--o{ DEPARTMENT : "has sub-units"
    DEPARTMENT ||--o{ CABINET : owns
    DEPARTMENT ||--o{ USERDEPTROLE : scopes
    USER ||--o{ USERDEPTROLE : has
    ROLE ||--o{ USERDEPTROLE : grants
    ROLE ||--o{ ROLEPERMISSION : has
    PERMISSION ||--o{ ROLEPERMISSION : grants

    CABINET ||--o{ CATEGORY : contains
    CATEGORY ||--o{ CATEGORY : "has sub-categories"
    CABINET ||--o{ FILERECORD : houses
    CATEGORY ||--o{ FILERECORD : classifies

    FILERECORD ||--o{ CORRESPONDENCE : contains
    FILERECORD ||--o{ FILEMOVEMENT : "tracked by"
    FILERECORD }o--|| USER : "opened by"

    CORRESPONDENCE ||--o{ ATTACHMENT : "evidenced by"
    CORRESPONDENCE ||--o{ STATUSHISTORY : "tracked by"
    CORRESPONDENCE ||--o{ CORRESPONDENCETAG : tagged
    CORRESPONDENCE }o--|| USER : "assigned to"
    CORRESPONDENCE }o--o| LETTERTEMPLATE : "generated from"

    TAG ||--o{ CORRESPONDENCETAG : used-in

    USER ||--o{ AUDITLOG : performs
    USER ||--o{ NOTIFICATION : receives

    DEPARTMENT {
        int id PK
        string name
        string code
        int parent_department_id FK
        bool is_active
    }
    USER {
        int id PK
        string full_name
        string email
        string phone
        bool is_active
    }
    ROLE {
        int id PK
        string name
        string description
    }
    PERMISSION {
        int id PK
        string code
        string description
    }
    USERDEPTROLE {
        int id PK
        int user_id FK
        int department_id FK
        int role_id FK
        bool is_primary
    }
    CABINET {
        int id PK
        int department_id FK
        string name
        string code
        string room_location
        string shelf_location
    }
    CATEGORY {
        int id PK
        int cabinet_id FK
        int parent_category_id FK
        string name
        string code
    }
    FILERECORD {
        int id PK
        string file_number
        string title
        int department_id FK
        int cabinet_id FK
        int category_id FK
        string status
        string drawer_location
        bool is_confidential
        date opened_date
        date closed_date
        int opened_by FK
    }
    CORRESPONDENCE {
        int id PK
        int file_record_id FK
        string direction
        string reference_number
        string subject
        string sender_name
        string sender_org
        string recipient_name
        date date_on_letter
        date date_received
        date date_sent
        string received_by
        string signatory
        string priority
        string status
        int assigned_to FK
        int template_id FK
        int created_by FK
        datetime created_at
    }
    ATTACHMENT {
        int id PK
        int correspondence_id FK
        string file_path
        string file_type
        string original_filename
        int size_bytes
        int version_number
        bool is_primary
        text ocr_text
        int uploaded_by FK
        datetime uploaded_at
    }
    STATUSHISTORY {
        int id PK
        int correspondence_id FK
        string previous_status
        string new_status
        text comment
        int changed_by FK
        datetime changed_at
    }
    FILEMOVEMENT {
        int id PK
        int file_record_id FK
        int from_user FK
        int to_user FK
        string reason
        datetime moved_at
        datetime returned_at
    }
    LETTERTEMPLATE {
        int id PK
        string name
        string category
        int department_id FK
        text body_html
        bool is_active
        int created_by FK
    }
    TAG {
        int id PK
        string name
    }
    CORRESPONDENCETAG {
        int correspondence_id FK
        int tag_id FK
    }
    AUDITLOG {
        int id PK
        int actor_id FK
        string action
        string model_name
        int object_id
        text changes_json
        string ip_address
        datetime created_at
    }
    NOTIFICATION {
        int id PK
        int user_id FK
        string type
        string title
        bool is_read
        datetime created_at
    }
```

**Design notes:**
- `FileRecord` and `Correspondence` are deliberately separate: a **File** is the folder/dossier (long-lived, e.g. "Mr. Mensah — Staff Personnel File"); a **Correspondence** is one letter/memo living inside it. This matches how registries actually work and lets a file accumulate dozens of letters over years.
- `Attachment.version_number` supports re-scanning if the first scan was poor quality, without losing the original.
- `Attachment.ocr_text` exists now (nullable) so OCR can be switched on later via a background job without a schema change.
- `is_confidential` sits on `FileRecord` and is checked at the query level, not just hidden in the UI.

---

## 6. Incoming Letter Workflow (the wizard)

```mermaid
flowchart TD
    A[Letter physically arrives] --> B[Secretary opens 'Log Incoming Letter' wizard]
    B --> C["Step 1: Capture basics<br/>Date received, received by, signatory,<br/>sender, subject, priority"]
    C --> D["Step 2: Classify<br/>Select Department → Cabinet → Category<br/>→ existing File OR create new File"]
    D --> E["Step 3: Scan / Upload<br/>Upload PDF or photograph pages<br/>(auto-combined into one PDF, thumbnail generated)"]
    E --> F["Step 4: Route<br/>Assign to staff/dept head, set priority,<br/>optional due date"]
    F --> G["Step 5: Review & Confirm"]
    G --> H[System generates Reference Number<br/>e.g. REG/2026/000142]
    H --> I[Correspondence status = PENDING]
    I --> J[Assignee gets a notification]
    J --> K{Staff actions it}
    K -->|Update with comment| L[Status: IN_PROGRESS]
    L --> M[Status: ACTIONED]
    M --> N[Secretary files it]
    N --> O[Status: FILED]
    O --> P[Eventually: Status: ARCHIVED]
```

## 7. Outgoing Letter Workflow (templates)

```mermaid
flowchart TD
    A[Need to send a letter] --> B[Choose a Letter Template<br/>or start blank]
    B --> C[Fill placeholders:<br/>recipient, date, body, reference to a File]
    C --> D[Preview generated letter]
    D --> E{Needs approval?}
    E -->|Yes| F[Route to Dept Head for review]
    F --> G[Approved / Sent back with comment]
    E -->|No| H[Mark as Sent]
    G -->|Approved| H
    H --> I[Print, sign physically]
    I --> J[Scan the signed copy back in as Attachment]
    J --> K[Status: FILED under the linked File]
```

## 8. Correspondence Status Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> IN_PROGRESS: assignee starts work
    IN_PROGRESS --> PENDING: sent back for more info (comment required)
    IN_PROGRESS --> ACTIONED: work completed (comment required)
    ACTIONED --> FILED: secretary confirms filing
    FILED --> ARCHIVED: retention period reached
    FILED --> IN_PROGRESS: reopened (comment + permission required)
    ARCHIVED --> [*]
```

Every arrow above writes a row to `StatusHistory` with a mandatory comment — this is your "minute sheet," digitized.

---

## 9. High-Level Architecture

```mermaid
flowchart LR
    subgraph Frontend["React + TypeScript (Vite, Tailwind)"]
        UI1[Dashboard]
        UI2[Incoming Wizard]
        UI3[Outgoing/Templates]
        UI4[Cabinet Browser]
        UI5[Search]
        UI6[User & Role Admin]
    end

    subgraph Backend["Django + DRF"]
        API[REST API]
        AUTH[Auth + RBAC middleware]
        AUDIT[Audit signal hooks]
        MEDIA[Media processing<br/>Pillow / img2pdf]
    end

    subgraph Storage
        DB[(PostgreSQL)]
        FILES[(Media storage:<br/>local disk → S3/Cloudinary for prod)]
    end

    Frontend -->|HTTPS/JSON| API
    API --> AUTH
    API --> AUDIT
    API --> MEDIA
    API --> DB
    MEDIA --> FILES
```

**Django apps (modular by design):**

| App | Responsibility |
|---|---|
| `accounts` | Custom User model, auth (JWT/session), profile |
| `rbac` | Role, Permission, UserDepartmentRole |
| `departments` | Department (hierarchical), Cabinet |
| `filing` | Category, FileRecord, FileMovement |
| `correspondence` | Correspondence, Attachment, StatusHistory, Tag |
| `templates` | LetterTemplate, placeholder engine |
| `audit` | AuditLog + signal receivers used across all apps |
| `notifications` | Notification model (stub other modules will reuse) |
| `core` | Shared abstract models (`TimeStampedModel`, `SoftDeleteModel`), permission base classes |

This is exactly the seam where **future modules plug in**: a later `tasks` app (Daily Tasks & Reminders) reuses `accounts`, `departments`, `rbac`, and `notifications` — it doesn't touch `filing` or `correspondence` at all.

---

## 10. Frontend Structure (reusing your existing component library)

| Screen | Built from |
|---|---|
| Dashboard (pending letters, overdue items, files by status) | `StatCard`, `Table` |
| Incoming Letter Wizard (5 steps) | `Modal`, `InputField`, `SelectField`, `TextAreaField`, `Buttons` |
| Outgoing Letter / Template Composer | `SelectField` (template picker), `TextAreaField`, `Modal` preview |
| Cabinet/Category Browser (tree navigation) | `Table` + `TableFilters` for drill-down |
| File Detail (correspondence list, status timeline) | `Table`, status badges (new component), `Modal` |
| Search | `TableFilters` + `Table` (server-paginated) |
| User & Role Management | Pattern from `UserAccessModalContent.tsx`, adapted from schools/circuits to Departments/Roles |
| Route guarding | Pattern from `ProtectedRoute.tsx`, rewritten for the new role set (Super Admin / Dept Head / Secretary / Staff) instead of the schools-platform roles |

---

## 11. File & Image Handling Strategy

- **Accepted uploads:** PDF, JPG, PNG, TIFF (multi-page camera captures).
- **Multi-image → single PDF:** when a secretary photographs a 3-page letter, the wizard combines the images into one PDF (`img2pdf`) so the File Record always has one clean document per correspondence.
- **Optimization:** images are compressed and a thumbnail is generated (Pillow) for fast browsing in the Cabinet view without loading full-resolution scans.
- **Versioning:** re-uploading a scan creates a new `Attachment` version rather than overwriting — nothing is destroyed.
- **Storage:** local disk for development; for production on Render, a persistent disk or S3-compatible bucket (Render disks are fine short-term, but S3/Cloudinary is recommended once volume grows, since Render's ephemeral filesystem on the free/starter tier isn't safe for permanent records).
- **OCR-ready:** `Attachment.ocr_text` field exists from day one but stays empty until you're ready to turn on a background OCR job (Tesseract or a cloud OCR API) — at that point, Postgres full-text search (`tsvector`) lights up "search inside letters" with no schema changes.

---

## 12. Non-Functional Requirements

- **Audit logging:** every create/update/delete/status-change/download is recorded via Django signals into `AuditLog`, independent of the model being touched — this is what lets you answer "who saw this file and when."
- **Soft delete:** nothing in `filing` or `correspondence` is hard-deleted; records are archived, not destroyed.
- **Confidentiality:** `is_confidential` files are excluded from list/search queries for any role below Dept Head unless explicitly granted — enforced at the queryset level, not just hidden in the UI.
- **Reference number format (proposed, editable):** `{DEPT-CODE}/{YEAR}/{SEQUENCE}` e.g. `REG/2026/000142` — auto-incremented per department per year, editable by users with the right permission to match legacy paper numbers.
- **Environment config:** `.env` with `DJANGO_SECRET_KEY`, `DATABASE_URL`, `ALLOWED_HOSTS`, `MEDIA_BACKEND`, `CORS_ALLOWED_ORIGINS` — ready for Render deployment (web service + managed Postgres).

---

## 13. Decisions Confirmed

| Item | Decision |
|---|---|
| Starter Cabinets/Categories | Pre-load a default set; **Super Admin can delete/edit** any of them (not locked/system-protected) |
| Letter templates | Real list not ready yet — ship with **demo templates** now, swap in real ones later without a schema change |
| Branding | **UEW colors** — `#2B2B8F` (primary), `#CC0000` (accent) — clean, minimal use (headers, active states, buttons), not overpowering the interface |
| Overdue tracking | **Yes** — correspondence gets a "respond by" date; dashboard flags overdue items |

### 13.1 Proposed starter Cabinets & Categories (for your approval)

Since Super Admin can delete/rename these freely, I'll seed something sensible rather than leave it empty on first login:

- **General Correspondence** — Incoming Mail, Outgoing Mail, Circulars & Notices
- **Personnel / HR** — Staff Files (per-person subject files created on demand), Appointments, Queries & Discipline, Leave
- **Finance** — Payroll, Requisitions, Invoices & Receipts
- **Academic / Programs** *(rename or delete if not relevant to your unit)*
- **Administration** — Minutes & Reports, Policy Documents, Internal Memos

Each of these becomes one `Cabinet` per department, with the listed items as `Category` rows underneath. Tell me if this is close, or if you'd rather I use a shorter/different starter set.

### 13.2 Demo letter templates (placeholder set, swappable later)

I'll ship 4 generic ones so Outgoing Letters aren't empty on day one:
1. **General Memo** — internal, header + body + CC line
2. **Introduction Letter** — recipient org, purpose, bearer's name
3. **Query Letter** — subject staff, incident, response deadline
4. **Invitation Letter** — event, date/venue, RSVP line

These use the same placeholder engine as your real templates will, so replacing them later is a content change, not a code change.

### 13.3 Overdue logic (proposed default — confirm or adjust)

| Priority | Default "respond by" window (from date received) |
|---|---|
| Urgent | 2 working days |
| High | 5 working days |
| Normal | 10 working days |
| Low | No auto-deadline (manual only) |

Dashboard shows an **Overdue** StatCard and highlights those rows in the Table. Editable per-letter if a specific deadline is already stated in the letter itself.

### 13.4 A few things I think would help (flagging for your approval — not building yet)

- **Daily "Attention Needed" digest** on the dashboard: overdue + due-today + newly-assigned, grouped — costs nothing extra since the data already exists.
- **QR/barcode label per File Record** (printable), so the physical folder can be scanned to jump straight to its digital record — useful for your physical-tracking requirement, but adds a small print-layout task. Optional for Phase 1 or Phase 2.
- **"Recently viewed files"** on each user's dashboard — small UX win for a secretary handling many files a day.

Say yes/no/later on any of these and I won't add anything you didn't ask for.

---

## 14. Build Plan (next step — confirm before I start)

1. **Phase 1a:** Django project scaffold — `core`, `accounts`, `rbac`, `departments` apps + migrations + seed data (roles, starter cabinets/categories, demo templates)
2. **Phase 1b:** `filing` + `correspondence` apps — models, serializers, permission classes, the incoming-letter and outgoing-letter API endpoints
3. **Phase 1c:** `audit` + `notifications` — signal hooks wired into everything above
4. **Phase 2:** React frontend — auth/RBAC routing, Dashboard, Incoming Wizard, Cabinet Browser, File/Correspondence detail, Search, Template composer, User & Role admin
5. **Phase 3:** Deployment package — `.env.example`, Render config, seed script, zipped and ready to run

I'll build and share **Phase 1a first** so you can sanity-check the roles/departments/seed data structure before I build on top of it — rather than delivering everything at once and finding a mismatch late.

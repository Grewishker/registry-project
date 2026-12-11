# Vercel deployment

This deployment shares one hosted database and private file store between
computers. The React app and Django API are separate Vercel projects from
the same Git repository. The frontend also contains a small Vercel Function
that authorizes direct uploads to private Vercel Blob storage; scanned files
do not pass through the Django request-size limit.

## 1. Create the hosted services

1. Create a Neon PostgreSQL database and copy its pooled `DATABASE_URL`.
   Keep the URL private.
2. Create a Vercel Blob store with **Private** access. Connect it to both
   Vercel projects. Enable the read-write token environment variable for
   the frontend project, where the direct-upload function needs it.
   Vercel creates `BLOB_READ_WRITE_TOKEN`; do not put it in source control
   or any `VITE_` variable. The backend uses Vercel's project OIDC
   connection to access the same store.
3. Import this repository into Vercel twice:
   - **Backend project:** set Root Directory to `registry-backend`.
   - **Frontend project:** set Root Directory to `registry-frontend`.
   Use separate projects so the public SPA and Django API can deploy and
   scale independently. The frontend's `/api/blob-upload` function is
   deployed with the SPA project.

## 2. Configure the backend project

Set these Production environment variables in the backend Vercel project:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon connection string, including its required SSL parameters |
| `DJANGO_SECRET_KEY` | A unique, randomly generated secret |
| `DEBUG` | `False` |
| `ALLOWED_HOSTS` | Backend production domain and any preview domains in use |
| `CORS_ALLOWED_ORIGINS` | Exact frontend production origin, e.g. `https://registry.example.com` |
| `CSRF_TRUSTED_ORIGINS` | Exact frontend origin and backend origin |
| `VERCEL_BLOB_STORAGE` | `True` |

Set equivalent values for Preview only if you intend to use preview
deployments with production or preview data. Avoid sharing production
secrets with untrusted preview branches.

Vercel's Python runtime reads `registry-backend/.python-version` and the
Django ASGI entry point (`config/asgi.py`). Static assets are collected
during the Vercel build. The API uses Neon for durable relational data and
private Blob storage for attachments and letterhead images.

## 3. Configure the frontend project

Set these Production environment variables in the frontend Vercel project:

| Variable | Value |
|---|---|
| `VITE_API_BASE_URL` | Backend URL ending in `/api`, e.g. `https://registry-api.vercel.app/api` |
| `VITE_BLOB_UPLOAD_URL` | `/api/blob-upload` |
| `REGISTRY_API_URL` | Same backend URL ending in `/api` |
| `BLOB_READ_WRITE_TOKEN` | Automatically added when connecting the private Blob store |

`VITE_` variables are embedded in the built client app and must never
contain secrets. `REGISTRY_API_URL` and `BLOB_READ_WRITE_TOKEN` are used
only by the frontend's server function.

## 4. Initialize the database

Install the backend dependencies locally, link the backend folder to its
Vercel project, then pull the backend environment values into
`registry-backend/.env.local`:

```powershell
cd registry-backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
npx vercel@latest link
npx vercel@latest env pull .env.local
python manage.py migrate
python manage.py seed_rbac
python manage.py seed_departments --code REG --name "Registry Office"
python manage.py createsuperuser
```

The Vercel CLI runs via Node.js/npm, not the Python virtual environment.
`npx` downloads and runs it without requiring a global install. When
prompted, select the Vercel team and backend project.

Keep `.env.local` private; it is ignored by Git. Run `migrate` again after
deploying future model changes. Never run demo seeding commands against
an existing production database without checking their effects first.

## 5. Deploy and verify

Deploy both Vercel projects from the connected Git repository. Visit the
frontend URL, sign in with the Super Admin account, and test:

1. Create a test file and correspondence.
2. Upload a PDF larger than 4.5 MB and a few scanned photos. Confirm both
   appear in the correspondence and can be previewed/downloaded while signed in.
3. Open the same record from another computer to confirm shared data.
4. Confirm a signed-out browser cannot retrieve an attachment or letterhead
   image from its API URL.

Large attachment uploads are limited to 25 MB. Letterhead images are
uploaded through the Django API and should remain below Vercel's 4.5 MB
request limit. Local development
without Vercel uses the existing multipart upload path and filesystem
storage; set `VITE_BLOB_UPLOAD_URL=/api/blob-upload` only when running the
frontend through `vercel dev` with a connected Blob store.

## Important

- Vercel Functions have ephemeral local filesystems. Do not rely on local
  `media/` for deployed records; set `VERCEL_BLOB_STORAGE=True`.
- Database and Blob services must be provisioned in the user's Vercel and
  Neon accounts. No credentials are included in this repository.
- Attachment API links require a valid authenticated session. The Blob
  store itself is private; never switch it to public for convenience.
- Keep backups of the Neon database and review Blob retention separately.
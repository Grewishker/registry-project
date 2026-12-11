# Office LAN deployment

This deployment runs one shared Django API and PostgreSQL database for the
office. Staff use the React app from a browser; supported browsers can install
it as a desktop-style PWA. Uploaded correspondence scans are stored in a
persistent Docker volume and are only served through authenticated API
downloads.

## Requirements

- An always-on office server with a stable LAN IP or hostname. A Linux server
  with Docker Engine and the Docker Compose plugin is recommended.
- A trusted HTTPS certificate for the server hostname before entering real
  office records. Use a certificate issued by your organization or a trusted
  internal certificate authority, and ensure the client computers trust it.
- Firewall access to port 443 from the office network. Do not expose PostgreSQL
  to the LAN or the public internet.

The app's PWA service worker does not cache API responses or uploaded media.
Offline access to registry records is not supported.

## Configure and start

From the repository root on the server:

1. Copy `.env.lan.example` to `.env.lan`.
2. Set `POSTGRES_PASSWORD` to a random hexadecimal password and
   `DJANGO_SECRET_KEY` to a separate, long random secret. For example:

   ```sh
   python3 -c "import secrets; print(secrets.token_hex(32))"
   ```

3. Set `ALLOWED_HOSTS` to include the server's IP and LAN hostname. Set
   `CSRF_TRUSTED_ORIGINS` to the HTTPS origin, for example
   `https://registry.office.lan`.
4. Replace `registry.office.lan` in `deployment/nginx-https.conf` with the
   server's actual LAN hostname. Put the issued certificate and private key at
   `certs/fullchain.pem` and `certs/privkey.pem`. Keep the private key out of
   source control and restrict its file permissions.
5. Enable HTTPS and secure cookies in `.env.lan`:

   ```text
   SECURE_SSL_REDIRECT=True
   SESSION_COOKIE_SECURE=True
   CSRF_COOKIE_SECURE=True
   ```

6. Start the stack:

   ```sh
   docker compose --env-file .env.lan \
     -f docker-compose.yml \
     -f deployment/docker-compose.https.yml \
     --profile https up --build -d
   ```

   Django applies database migrations and collects static files when it starts.
   The frontend's API uses the same HTTPS origin, so no CORS exception is
   needed.

7. Seed the initial roles, department, and demo templates, then create the
   first administrator:

   ```sh
   docker compose --env-file .env.lan exec backend \
     python manage.py seed_all --dept-code REG --dept-name "Registry Office"
   docker compose --env-file .env.lan exec backend python manage.py createsuperuser
   ```

Staff can then open `https://registry.office.lan` and install the app from
their browser's install option.

## Temporary local test only

The frontend is bound to `127.0.0.1:8080` by default, so it is only reachable
on the server until HTTPS is configured. To briefly test from another office
computer without TLS, set `APP_BIND_ADDRESS=0.0.0.0` and allow the configured
`APP_PORT` only on the private LAN firewall. HTTP does not encrypt passwords,
tokens, or registry traffic. Do not use this mode for real records; restore
`APP_BIND_ADDRESS=127.0.0.1` and use the HTTPS proxy.

## Data and backups

PostgreSQL and uploaded files live in separate persistent Docker volumes:
`database-data` and `uploaded-media`. Back up both on a schedule to storage
outside the server, protect the backups, and test restoring them before
relying on the system. `docker compose down` preserves the volumes; do not use
`docker compose down -v` unless you intend to delete the database and uploads.
The helper below writes a database dump and media archive; pass it a directory
on secure backup storage:

```sh
sh deployment/backup.sh /path/to/secure/backup/location
```

## Operations

```sh
docker compose --env-file .env.lan \
  -f docker-compose.yml \
  -f deployment/docker-compose.https.yml \
  --profile https ps
docker compose --env-file .env.lan \
  -f docker-compose.yml \
  -f deployment/docker-compose.https.yml \
  --profile https logs -f backend
```

Apply application updates by pulling the new source and rerunning the start
command with `--build`. Take and verify backups before updating.

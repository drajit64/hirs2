# SMART MEDICAL LIBRARY & HEALTH RESEARCH INTELLIGENCE SYSTEM — V3.1

Cloudflare-native: static front end + Worker API + D1 + R2 uploads.

## New in V3.1

Three academic workplaces were added, each with its own work fields:

**Researchers** — Profile Management · Knowledge Resources · Assistance for Literature Work · Resource Aggregation · Publications (Workshops & Conferences) · Reference Management · Interaction with Guide · Thesis Submission

**Guides / Supervisors** — Dashboard · Profile Management · Work Progress Tracking · Interaction with Researchers · Knowledge Resources

**Universities** — Dashboard · Profile Management (Researcher & Guide) · Communication / Intimation Module among Researchers, Guides and University · Work Progress View · Report Generation

Every work field is a working panel: add a record, attach a file (live mode stores it in R2), and download it again later.

## Also in V3

- Real accounts: register / sign in against D1, PBKDF2-SHA256 (150k iterations), HttpOnly session cookies.
- First account registered = approved supervisor. Later accounts are `pending` until approved from the Workplace Supervisor workspace.
- Roles: 17 workplaces, including Workplace Supervisor, DAC Member, Training & Workshop Studio and CMREMS.
- Training & Workshop Studio: create sessions, drag-and-drop upload, authenticated download.
- Uploads capped at 25 MB, extension allow-list, unguessable R2 key.
- Visual refresh: aurora background, glass navigation rail, animated progress rings, toasts.

## Deploy

```bash
npm install -g wrangler
wrangler login

wrangler d1 create smart-medical-library-db      # paste id into wrangler.toml
wrangler r2 bucket create smart-medical-library-uploads
wrangler d1 execute smart-medical-library-db --remote --file=./schema.sql
wrangler deploy
```

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | /api/auth/register · /api/auth/login · /api/auth/logout | accounts |
| GET | /api/auth/me | current user + step progress |
| GET/POST | /api/me/workspace/:id/steps | workflow step progress |
| GET/POST | /api/records | work-field records |
| POST | /api/records/:id/file | attach a file to a record (R2) |
| GET | /api/files/:id | authenticated download |
| GET/POST | /api/proposals · /api/tickets · /api/trainings · /api/events | registers |
| POST/GET | /api/trainings/:id/materials | studio uploads |
| GET | /api/admin/users | supervisor queue |
| POST | /api/admin/users/:id/status | approve / suspend |

## Security

PBKDF2-SHA256 with per-user salt · session tokens stored only as SHA-256 hashes · `HttpOnly; Secure; SameSite=Lax` cookies · parameterised SQL · allow-listed upload types · authenticated file downloads · `_headers` sets nosniff, DENY framing and strict referrer/permissions policies.

Before clinical use you still need ethics/legal sign-off, MFA or SSO, rate limiting, audit export, backup/DR, penetration testing and a retention schedule. Never upload identifiable patient data.

## Offline demo

Open `public/index.html` directly — no backend is detected and the app runs in demo mode with browser-local records.

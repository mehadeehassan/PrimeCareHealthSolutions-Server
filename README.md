# PrimeCare Health Solutions — Backend

A complete REST API for the PrimeCare Health Solutions website and admin panel. It is built with **Node.js, Express 5, MongoDB and Mongoose**, with **Better Auth** handling accounts, sessions and password security.

This backend is intentionally separate from the frontend. Everything in this folder can be installed, run and deployed on its own.

---

## 1. Tech stack

| Concern | Choice |
| --- | --- |
| Runtime | Node.js 20+ (tested on Node 24) |
| Web framework | Express 5 |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | Better Auth + Better Auth MongoDB adapter |
| Image storage | Cloudinary |
| Validation | Small hand-written validators (no schema library) |
| Tests | Node's built-in test runner + Supertest + `mongodb-memory-server` |

---

## 2. Requirements

- Node.js 20 or newer
- npm
- A MongoDB database (local MongoDB, Docker, or MongoDB Atlas)
- Optional: a Cloudinary account for image uploads

---

## 3. Quick start

### Step 1 — Install dependencies

```bash
cd backend
npm install
```

### Step 2 — Create your environment file

```bash
cp .env.example .env
```

Open `.env` and fill in real values. At minimum you must set:

- `MONGODB_URL`
- `BETTER_AUTH_SECRET` (at least 32 characters)
- `BETTER_AUTH_URL` (for example `http://localhost:5000`)

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 3 — Start MongoDB

Use a local server, Docker, or an Atlas connection string. Example local URL:

```
mongodb://127.0.0.1:27017/primecare
```

### Step 4 — Create the first Super Admin

There is deliberately no public sign-up. The bootstrap script creates the first account and gives it the `super_admin` role:

```bash
npm run create-super-admin -- \
  --email=admin@example.com \
  --password="A-strong-password" \
  --name="Site Owner"
```

You can also set `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` and `SUPER_ADMIN_NAME` in the environment instead of passing flags.

The script:

- refuses to run if a Super Admin already exists,
- refuses duplicate emails,
- creates the account through Better Auth (so the password is hashed correctly),
- marks the email as verified and assigns `super_admin`.

### Step 5 — Run the server

```bash
npm run dev     # restarts on file changes
# or
npm start       # normal start
```

The API listens on `http://localhost:5000` by default.

### Populate the configured Atlas database from the structured source

Set `MONGODB_URL` to the configured Atlas connection string and set `DATABASE_NAME=primecare`. With `NODE_ENV=development`, validate and apply the migration with:

```bash
npm run seed:content -- --validate-only
npm run seed:content
npm run verify:atlas
```

The Atlas migration accepts only MongoDB Atlas and the exact database name `primecare`. It verifies the selected database before importing, validates records through existing backend validators and services, resolves department/category/homepage references, preserves and skips administrator-managed content, and never deletes records. It does not create or alter Better Auth accounts, passwords, sessions, contact messages, or activity records. `verify:atlas` reports actual collection counts and checks content relationships. See `data/README.md` for source identities and image paths. The separate local database helper remains available only for isolated legacy/demo workflows.

### Translation catalog migration and management

The English and Bangla catalogs are stored together in the Atlas `translations` collection under the `messages` key. Before a production migration, create a private full-database backup outside the repository, then apply the idempotent migration and verify it:

```bash
NODE_ENV=development npm run backup:atlas -- --output-dir=/absolute/private/backup-directory
NODE_ENV=development npm run migrate:translations -- --apply --source-dir=/absolute/private/catalog-source --backup-manifest=/absolute/private/backup-directory/backup.json.gz.manifest.json
npm run verify:atlas
```

The translation migration refuses non-Atlas targets and any database other than `primecare`; writes require a verified private backup manifest. It preserves an existing valid catalog, enforces identical English/Bangla message keys, and additively grants `translations.view` and `translations.update` to the existing `admin` role. Public catalogs are served at `GET /api/v1/translations/:locale` with a 60-second public cache. Admins manage both catalogs through `GET` and `PUT` /api/v1/admin/translations; the Admin API enforces the respective permissions. The migration script has no repository source-file dependency: supply `en.json` and `bn.json` from a private archive or staging directory with `--source-dir`.

Production database connections disable automatic collection and index creation and skip per-model initialization to avoid repeating that work in each serverless instance. Apply any new schema indexes through a deliberate database migration before deploying code that depends on them.

### Step 6 — Check it is alive

```bash
curl http://localhost:5000/health
```

```json
{
  "success": true,
  "message": "PrimeCare API is running.",
  "data": { "service": "primecare-backend" }
}
```

---

## 4. Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | No | `development`, `test` or `production`. Defaults to `development`. |
| `PORT` | No | HTTP port. Defaults to `5000`. |
| `MONGODB_URL` | Yes | MongoDB connection string. |
| `DATABASE_NAME` | Yes | Atlas content migration requires exactly `primecare`. |
| `BETTER_AUTH_SECRET` | Yes | Secret used by Better Auth. Minimum 32 characters. |
| `BETTER_AUTH_URL` | Yes | Public base URL of this API. Used for cookies and trusted origins. |
| `CORS_ORIGINS` | No | Comma-separated allowed frontend origins. Defaults to `http://localhost:3000` and `http://localhost:5173`. |
| `TRUST_PROXY` | No | Number of proxy hops when behind Nginx/a load balancer. `0` means direct connections. |
| `CLOUDINARY_CLOUD_NAME` | No | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | No | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | No | Cloudinary API secret. |
| `CLOUDINARY_FOLDER` | No | Folder prefix for uploads. Defaults to `primecare`. |
| `ALLOW_BOOTSTRAP_SIGNUP` | No | Must stay `false`. The bootstrap script enables it for its own process only. The server refuses to start in production when it is `true`. |

Never commit `.env`. It is already listed in `.gitignore`.

---

## 5. Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Starts the API. |
| `npm run db:local:content` | Starts the persistent loopback-only local development database used by the content seeder. |
| `npm run dev` | Starts with Node's watch mode. |
| `npm run seed` | Creates default roles, settings and homepage content if missing. Safe to run repeatedly. |
| `npm run seed:content` | Validates and idempotently migrates the structured website content to the explicitly named Atlas database. |
| `npm run verify:atlas` | Reports actual collection counts from the explicitly named Atlas database. |
| `npm run backup:atlas -- --output-dir=...` | Creates and verifies a private Extended JSON backup of Atlas documents, collection options, and indexes. |
| `npm run migrate:translations -- --apply --source-dir=... --backup-manifest=...` | Idempotently imports the bilingual translation catalog to Atlas and grants the Admin role translation permissions. |
| `npm run create-super-admin -- ...` | Creates the first Super Admin. |
| `npm run create:demo-admin` | Creates the local-only `admin@primecare.test` demo Super Admin and prints its generated password. |
| `npm run seed:demo` | Seeds fictional bilingual demo records for the Admin and public website. |
| `npm test` | Runs the API test suite against an in-memory MongoDB. |

The server also runs the idempotent seed logic on startup, so `npm run seed` is mainly useful after pointing at an existing database.

Demo commands require `NODE_ENV=development` and a MongoDB URI on loopback (`localhost`, `127.0.0.1`, or `::1`). Configure a dedicated local database such as `primecare_demo`; remote database hosts are refused. Keep `ALLOW_BOOTSTRAP_SIGNUP=false` in `.env`. The generated password is stored in the Git-ignored `../docs/demo-credentials.local.md`. Read `../docs/demo-setup.md` before running either command.

---

## 6. Project structure

```
backend/
├── app.js                 # Express app wiring and middleware order
├── index.js               # Server startup and graceful shutdown
├── Common/
│   └── Validate.js        # Shared validation helpers
├── Config/
│   ├── AccessControl.js   # Better Auth access-control statements
│   ├── Auth.js            # Better Auth configuration and plugins
│   ├── Cloudinary.js      # Upload/delete helpers
│   ├── Constants.js       # Statuses, limits, allowed folders
│   ├── Cors.js            # CORS allow-list
│   ├── Database.js        # Mongoose connection and serialization
│   ├── Env.js             # Environment loading and validation
│   └── Permissions.js     # Permission catalogue and default roles
├── Controller/            # HTTP request/response handlers
├── Middleware/            # Auth, permissions, rate limits, errors, uploads
├── Models/                # Mongoose schemas
├── Repository/            # Database queries
├── Routes/                # Public, admin and auth route tables
├── Service/               # Business rules
├── Utils/                 # AppError, response helpers, slug, sanitize
├── Validation/            # Per-module input validation
├── scripts/               # Seed and Super Admin bootstrap
└── tests/                 # End-to-end API tests
```

The flow for a request is:

```
Route → Middleware (auth, permission, validation) → Controller → Service → Repository → Mongoose
```

Controllers never contain database queries, and repositories never contain business rules.

---

## 7. API conventions

### Base URL

```
http://localhost:5000/api/v1
```

### Success response

```json
{
  "success": true,
  "message": "Doctors loaded.",
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 1
  }
}
```

### Error response

```json
{
  "success": false,
  "message": "Validation failed.",
  "details": ["email must be a valid email address."]
}
```

### Pagination, search, filtering and sorting

List endpoints accept:

- `page` (default `1`)
- `limit` (default `20`, maximum `100`)
- `search` (module-specific text search)
- module filters such as `status`, `department`, `featured`, `category`, `role`
- `sort` where supported (for example `sort=createdAt` or `sort=-displayOrder`)

### Status codes

| Code | Meaning |
| --- | --- |
| `200` | Request succeeded. |
| `201` | Resource created. |
| `400` | Invalid input or business rule violation. |
| `401` | Missing or invalid session. |
| `403` | Authenticated but not allowed. |
| `404` | Resource not found. |
| `409` | Duplicate value (for example a slug already exists). |
| `429` | Rate limit exceeded. |
| `500` | Unexpected server error. |
| `503` | Image storage is not configured. |

---

## 8. Authentication

Authentication is handled by Better Auth. Sessions can be sent either as cookies (for a browser frontend) or as a Bearer token (for mobile/API clients).

### Sign in

```http
POST /api/auth/sign-in/email
Content-Type: application/json

{
  "email": "admin@example.com",
  "password": "A-strong-password"
}
```

The response includes a session token (also exposed through the `set-auth-token` header). Use it like this:

```http
Authorization: Bearer <token>
```

### Current admin session

```http
GET /api/v1/admin/me
Authorization: Bearer <token>
```

### Sign out

```http
POST /api/v1/admin/logout
Authorization: Bearer <token>
```

### Public sign-up

Public sign-up is disabled. Create accounts from the admin user-management API or with the bootstrap script. This prevents strangers from registering themselves into your admin panel.

### Better Auth endpoints

Better Auth exposes its own endpoints under `/api/auth/*` (for example `sign-in/email`, `sign-out`, `get-session`). Its powerful admin endpoints under `/api/auth/admin/*` are wrapped by the application's permission gate, so they cannot bypass the role system described below.

---

## 9. Roles and permissions

The application has its own role-based access control layer on top of Better Auth. Better Auth proves **who** the user is; the application decides **what** they may do.

### System roles

| Role | Description |
| --- | --- |
| `super_admin` | Full access (`*`). Cannot be deleted. At least one active Super Admin is always kept. |
| `admin` | Day-to-day content, doctors, tests, messages and uploads. By default it cannot manage users, roles or settings. |

### Custom roles

Create any number of roles and choose exactly which permissions they receive:

```http
POST /api/v1/admin/roles
Authorization: Bearer <super-admin-token>
Content-Type: application/json

{
  "name": "content_editor",
  "label": "Content Editor",
  "permissions": ["doctors.view", "doctors.create", "doctors.update", "faqs.view"]
}
```

Assign a role when creating or updating a user:

```http
PATCH /api/v1/admin/users/<userId>/role
Content-Type: application/json

{ "role": "content_editor" }
```

Permissions use the format `resource.action`, for example:

```
dashboard.view
doctors.view | doctors.create | doctors.update | doctors.delete | doctors.publish
departments.view | departments.create | departments.update | departments.delete
tests.* | testCategories.* | services.*
homepage.view | homepage.update
pages.* | gallery.* | contactMessages.* | faqs.* | testimonials.*
settings.view | settings.update
users.view | users.create | users.update | users.suspend
roles.view | roles.create | roles.update | roles.delete
activityLogs.view
uploads.create | uploads.delete
```

The full catalogue lives in `Config/Permissions.js`.

### Safety rules

- A user cannot change their own role.
- A user cannot suspend themselves.
- The last active Super Admin cannot be demoted or suspended.
- Deleting a role that is still assigned to users is rejected.
- System roles cannot be deleted.
- Unknown permissions are rejected.

---

## 10. API reference

### Public endpoints (no login)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Health check. |
| `GET` | `/api/v1/doctors` | Published doctors, with pagination/search/department/featured filters. |
| `GET` | `/api/v1/doctors/:slug` | One published doctor. |
| `GET` | `/api/v1/departments` | Active departments. |
| `GET` | `/api/v1/departments/:slug` | One active department. |
| `GET` | `/api/v1/test-categories` | Active test categories. |
| `GET` | `/api/v1/test-categories/:slug` | One active test category. |
| `GET` | `/api/v1/tests` | Published diagnostic tests. |
| `GET` | `/api/v1/tests/:slug` | One published test. |
| `GET` | `/api/v1/services` | Published services. |
| `GET` | `/api/v1/services/:slug` | One published service. |
| `GET` | `/api/v1/pages/:slug` | Published CMS page. |
| `GET` | `/api/v1/homepage` | Published homepage content. |
| `GET` | `/api/v1/gallery` | Gallery images. |
| `GET` | `/api/v1/faqs` | Published FAQs. |
| `GET` | `/api/v1/testimonials` | Visible testimonials. |
| `GET` | `/api/v1/settings/public` | Public site settings only. |
| `POST` | `/api/v1/contact-messages` | Submit the public contact form. |

Public reads only return published/active content. Drafts, archived items, internal notes and audit data are never exposed.

### Admin endpoints (login required)

All admin endpoints are under `/api/v1/admin` and require a valid session plus the listed permission.

#### Session

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/me` | Logged in |
| `POST` | `/logout` | Logged in |
| `GET` | `/dashboard` | `dashboard.view` |

#### Doctors

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/doctors` | `doctors.view` |
| `POST` | `/doctors` | `doctors.create` |
| `GET` | `/doctors/:id` | `doctors.view` |
| `PATCH` | `/doctors/:id` | `doctors.update` |
| `DELETE` | `/doctors/:id` | `doctors.delete` |
| `PATCH` | `/doctors/:id/status` | `doctors.publish` |
| `PATCH` | `/doctors/:id/featured` | `doctors.update` |

#### Departments

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/departments` | `departments.view` |
| `POST` | `/departments` | `departments.create` |
| `GET` | `/departments/:id` | `departments.view` |
| `PATCH` | `/departments/:id` | `departments.update` |
| `DELETE` | `/departments/:id` | `departments.delete` |
| `PATCH` | `/departments/:id/status` | `departments.update` |

#### Diagnostic tests and categories

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/test-categories` | `testCategories.view` |
| `POST` | `/test-categories` | `testCategories.create` |
| `GET` | `/test-categories/:id` | `testCategories.view` |
| `PATCH` | `/test-categories/:id` | `testCategories.update` |
| `DELETE` | `/test-categories/:id` | `testCategories.delete` |
| `PATCH` | `/test-categories/:id/status` | `testCategories.update` |
| `GET` | `/tests` | `tests.view` |
| `POST` | `/tests` | `tests.create` |
| `GET` | `/tests/:id` | `tests.view` |
| `PATCH` | `/tests/:id` | `tests.update` |
| `DELETE` | `/tests/:id` | `tests.delete` |
| `PATCH` | `/tests/:id/status` | `tests.publish` |
| `PATCH` | `/tests/:id/featured` | `tests.update` |

#### Services, pages and homepage

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/services` | `services.view` |
| `POST` | `/services` | `services.create` |
| `GET` | `/services/:id` | `services.view` |
| `PATCH` | `/services/:id` | `services.update` |
| `DELETE` | `/services/:id` | `services.delete` |
| `PATCH` | `/services/:id/status` | `services.publish` |
| `PATCH` | `/services/:id/featured` | `services.update` |
| `GET` | `/pages` | `pages.view` |
| `POST` | `/pages` | `pages.create` |
| `GET` | `/pages/:id` | `pages.view` |
| `PATCH` | `/pages/:id` | `pages.update` |
| `DELETE` | `/pages/:id` | `pages.delete` |
| `PATCH` | `/pages/:id/status` | `pages.publish` |
| `GET` | `/homepage` | `homepage.view` |
| `PATCH` | `/homepage` | `homepage.update` |

#### Gallery, messages, FAQs and testimonials

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/gallery` | `gallery.view` |
| `POST` | `/gallery` | `gallery.create` |
| `GET` | `/gallery/:id` | `gallery.view` |
| `PATCH` | `/gallery/:id` | `gallery.update` |
| `DELETE` | `/gallery/:id` | `gallery.delete` |
| `GET` | `/contact-messages` | `contactMessages.view` |
| `GET` | `/contact-messages/:id` | `contactMessages.view` |
| `PATCH` | `/contact-messages/:id/notes` | `contactMessages.update` |
| `PATCH` | `/contact-messages/:id/read` | `contactMessages.update` |
| `PATCH` | `/contact-messages/:id/resolve` | `contactMessages.update` |
| `PATCH` | `/contact-messages/:id/archive` | `contactMessages.update` |
| `DELETE` | `/contact-messages/:id` | `contactMessages.delete` |
| `GET` | `/faqs` | `faqs.view` |
| `POST` | `/faqs` | `faqs.create` |
| `GET` | `/faqs/:id` | `faqs.view` |
| `PATCH` | `/faqs/:id` | `faqs.update` |
| `DELETE` | `/faqs/:id` | `faqs.delete` |
| `PATCH` | `/faqs/:id/status` | `faqs.publish` |
| `GET` | `/testimonials` | `testimonials.view` |
| `POST` | `/testimonials` | `testimonials.create` |
| `GET` | `/testimonials/:id` | `testimonials.view` |
| `PATCH` | `/testimonials/:id` | `testimonials.update` |
| `DELETE` | `/testimonials/:id` | `testimonials.delete` |
| `PATCH` | `/testimonials/:id/visibility` | `testimonials.update` |

#### Translation catalogs

| Method | Path | Access |
| --- | --- | --- |
| `GET` | `/api/v1/translations/:locale` | Public (`en` or `bn` only) |
| `GET` | `/translations` | `translations.view` |
| `PUT` | `/translations` | `translations.update` |

#### Settings, users, roles, logs and uploads

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/settings` | `settings.view` |
| `PATCH` | `/settings` | `settings.update` |
| `GET` | `/users` | `users.view` |
| `POST` | `/users` | `users.create` |
| `GET` | `/users/:id` | `users.view` |
| `PATCH` | `/users/:id` | `users.update` |
| `PATCH` | `/users/:id/role` | `users.update` |
| `PATCH` | `/users/:id/suspend` | `users.suspend` |
| `PATCH` | `/users/:id/activate` | `users.suspend` |
| `GET` | `/roles` | `roles.view` |
| `POST` | `/roles` | `roles.create` |
| `PATCH` | `/roles/:name` | `roles.update` |
| `PUT` | `/roles/:name/permissions` | `roles.update` |
| `DELETE` | `/roles/:name` | `roles.delete` |
| `GET` | `/activity-logs` | `activityLogs.view` |
| `GET` | `/activity-logs/:id` | `activityLogs.view` |
| `POST` | `/uploads/image` | `uploads.create` |
| `DELETE` | `/uploads/image` | `uploads.delete` |

### Example: create a doctor

```bash
curl -X POST http://localhost:5000/api/v1/admin/doctors \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": { "en": "Dr. Ayesha Rahman", "bn": "ডা. আয়েশা রহমান" },
    "designation": { "en": "Consultant" },
    "specialization": { "en": "Interventional cardiology" },
    "experienceYears": 12
  }'
```

New content starts as `draft`. Publish it with:

```bash
curl -X PATCH http://localhost:5000/api/v1/admin/doctors/<id>/status \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "status": "published" }'
```

Only published content appears on the public endpoints.

---

## 11. Image uploads with Cloudinary

Images are **not** stored in MongoDB. Upload an image first, then save the returned URL in the relevant document.

```bash
curl -X POST http://localhost:5000/api/v1/admin/uploads/image \
  -H "Authorization: Bearer $TOKEN" \
  -F "image=@doctor.jpg" \
  -F "folder=doctors"
```

Allowed folders:

```
doctors, departments, tests, test-categories, services,
gallery, homepage, pages, settings
```

Limits:

- maximum 5 MB,
- image MIME types only,
- files are held in memory and streamed to Cloudinary, never written to disk.

If Cloudinary is not configured, uploads return `503` with a clear message. Everything else keeps working.

Delete an uploaded image with:

```http
DELETE /api/v1/admin/uploads/image
{ "publicId": "primecare/doctors/abc123" }
```

---

## 12. Security measures

- **Helmet** sets safe HTTP headers and disables `X-Powered-By`.
- **CORS allow-list** from `CORS_ORIGINS`; unknown origins are rejected.
- **Rate limiting**: 300 requests / 15 minutes per IP for the API, and 10 contact-form submissions / hour per IP. Better Auth additionally limits sign-in, sign-up and password-reset attempts.
- **Secure cookies** in production (`httpOnly`, `secure`, `sameSite=lax`).
- **Session checks on every request** (Better Auth cookie cache disabled) so a suspended account loses access immediately.
- **Input validation** on every body, query and route parameter, with allow-listed fields only.
- **NoSQL-injection protection**: request bodies reject `$`-prefixed keys and dangerous object keys, and query values are type-checked.
- **Consistent error handling** that does not leak stack traces or database internals to clients.
- **Audit logging** records who created, updated, published, deleted or changed each resource, including IP and user agent. Passwords, tokens and secrets are redacted.
- **Least privilege**: the `admin` role does not receive user, role or settings permissions by default.
- **Bootstrap protection**: public sign-up is disabled, the first Super Admin is created by a local script, and the server refuses to run in production with bootstrap sign-up enabled.
- **Mass-assignment protection**: services only read known fields from validated input.

---

## 13. Testing

```bash
npm test
```

The suite starts an in-memory MongoDB instance (downloaded automatically on first run) and exercises the real app, including Better Auth:

- health check and 404 handling,
- public listing and published-only visibility,
- contact form validation and submission,
- unauthenticated access rejection,
- dashboard counts,
- department and doctor creation, publishing and public detail,
- diagnostic test creation and price rules,
- FAQ publishing,
- public vs admin settings,
- homepage read/update,
- upload behaviour when Cloudinary is missing,
- custom role creation, permission denial and user suspension,
- protection of Better Auth's own admin endpoints,
- sign-out and session invalidation,
- activity-log recording.

Expected result:

```
tests 20
pass 20
fail 0
```

---

## 14. Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `Missing required environment variable(s)` | `.env` is missing or incomplete. |
| `BETTER_AUTH_SECRET must be at least 32 characters long` | Generate a longer secret. |
| `MongoDB connected` never appears | MongoDB is not running or `MONGODB_URL` is wrong. |
| `401 Authentication required` | No session cookie/Bearer token, or the session expired. |
| `403 You do not have permission` | The role lacks the required permission. |
| `503 Image storage is not configured` | Set the three Cloudinary variables. |
| CORS error in the browser | Add the frontend origin to `CORS_ORIGINS` and restart. |
| `A Super Admin already exists` | Use the admin API to create more users. |

---

## 15. Deployment notes

- Set `NODE_ENV=production`.
- Keep `ALLOW_BOOTSTRAP_SIGNUP=false`.
- Use HTTPS and set `BETTER_AUTH_URL` to the public HTTPS URL.
- Set `TRUST_PROXY` to the number of proxy hops if behind Nginx, a load balancer or a platform proxy.
- Run `npm run create-super-admin` once against the production database, then remove the credentials from your shell history.
- Store secrets in the hosting provider's secret manager, not in the repository.
- Point `MONGODB_URL` at a database user with access only to the application database.
# PrimeCareHealthSolutions-Server

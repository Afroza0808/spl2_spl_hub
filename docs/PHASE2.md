# Phase 2 - Authentication & Role Management (F-01, F-02, F-03)

Server-side sessions (`express-session`) in an HTTP-only cookie. No JWT, no tokens in the browser.

## What was added

| Area                                     | Files                                                                                                                                                                                                             |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migrations (additive, Phase 1 untouched) | `backend/migrations/202602010001..0007_*.js`: `batches`, `student_profiles`, `faculty_profiles`, `admin_profiles`, `user_roles`, `users.account_status_reason`, `sessions`, `password_reset_tokens`, `audit_logs` |
| Seed                                     | `backend/seeds/002_dev_batches.js` (batches 16-18, skipped in production)                                                                                                                                         |
| Config                                   | `backend/src/config/env.js` (new `auth` block), `backend/.env.example`                                                                                                                                            |
| Middleware                               | `authenticate.js`, `requirePermission.js` (the Phase 1 placeholders, now real), `csrfGuard.js`, `rateLimit.js`                                                                                                    |
| Auth module                              | `backend/src/modules/auth/` (routes, schemas, service, repository, session store, bootstrap)                                                                                                                      |
| Admin module                             | `backend/src/modules/admin/` (users list, approve, reject, revoke)                                                                                                                                                |
| Support                                  | `modules/audit`, `modules/mail`, `shared/security/password.js`, `shared/security/tokens.js`                                                                                                                       |
| CLI                                      | `backend/scripts/createAdmin.js` (`npm run admin:create`), `generateSecrets.js`                                                                                                                                   |
| Frontend                                 | `src/auth/` (AuthContext, guards), pages: Login, Register, Forgot/Reset password, Pending Approval, My Profile, Users & Approvals, Access denied; UI kit `Select`, `Textarea`                                     |
| Tests                                    | `backend/tests/auth.unit.test.js`, `auth.integration.test.js`; `frontend/src/app/App.test.jsx`                                                                                                                    |
| Postman                                  | `postman/SPL-Hub-Phase2.postman_collection.json`, `postman/SPL-Hub-Local.postman_environment.json`                                                                                                                |

## Design decisions (read this)

- **Sessions:** the cookie `spl.sid` is signed, `HttpOnly`, `SameSite=Lax`, `Secure` in production. It only holds a random id; the session row (user id only) lives in MySQL table `sessions`. A new id is issued at every login (no session fixation). Idle timeout 8 hours (`SESSION_TTL_HOURS`).
- **Roles and status are read from the database on every request.** Approval, rejection, revocation and password reset take effect immediately; a session never carries privileges.
- **Registration never grants privileges.** Faculty and Admin accounts start `PENDING` with `PENDING` role rows; unknown fields such as `roles` are rejected (400). "Both" creates two role rows (SUPERVISOR + EXAMINER) on one account.
- **Admin accounts:** an "IIT Admin" registration is only a _request_ (PENDING, no permissions) and can be approved only by an existing, active Admin. The very first Admin is created from the server command line (`npm run admin:create`), never through HTTP. Set `ALLOW_ADMIN_REGISTRATION_REQUESTS=false` to remove the Admin option from registration entirely. No self-approval; the last active Admin cannot be revoked.
- **Students** are ACTIVE immediately (interim for open decision OD-18; no email verification yet).
- **Password policy** (interim for OD-23): 10-72 characters, at least one letter and one digit. Hashing: bcrypt via `bcryptjs` (pure JavaScript, identical `$2b$` hashes, installs on Windows without build tools). Cost 12 (4 in tests).
- **Password reset:** the link contains a random 256-bit token; only its SHA-256 hash is stored; it is single-use (atomic claim), valid 30 minutes (`PASSWORD_RESET_TTL_MINUTES`), and a newer request cancels older links. Resetting ends all of the user's sessions. The email channel is open decision OD-22, so **no email service is integrated**: in development the link is printed in the API console as `[DEV MAIL] ...`; in production (`MAIL_TRANSPORT=none`) nothing is sent or logged.
- **CSRF:** every POST must send `X-Requested-With: spl-hub` (the React client and the Postman collection do), on top of `SameSite=Lax`.
- **Rate limiting** (per IP, in memory): login 10 failed attempts / 15 min, register 20, forgot+reset 10. Account lockout is not implemented (OD-23).
- **Security tightening of a Phase 1 endpoint:** `GET /api/v1/system/status` now requires an Admin (it exposes the database name and version).
- Not in this phase: email verification, account reactivation, profile editing, notifications to Admin (Phase 10).

## Install, migrate, seed

```bash
npm run install:all                 # new backend packages: bcryptjs, express-session, express-rate-limit, cross-env (dev)
copy backend\.env.example backend\.env     # macOS/Linux: cp backend/.env.example backend/.env
npm run db:setup                    # creates DB, runs all migrations (Phase 1 + 2), seeds roles/permissions/batches
```

If you already ran Phase 1: `npm run db:migrate && npm run db:seed` applies only the new migrations. Never edit an applied migration.

For production, generate a session secret: `npm run secrets:generate` (prints `SESSION_SECRET=...`).

## Create the first Admin

```bash
cd backend
npm run admin:create -- --email admin@iit.test --name "Ada Admin"        # password is asked (hidden)
npm run admin:create -- --email admin@iit.test --name "Ada Admin" --password "Admin-pass-2026"
```

Or set `BOOTSTRAP_ADMIN_EMAIL/NAME/PASSWORD` in `backend/.env`. IntelliJ: edit and run **7 Create admin**.
Expected: `Admin created: admin@iit.test (user_id 1). You can sign in now.`
A second run refuses (`An active Admin already exists...`); `--allow-additional` overrides this break-glass guard.

## Run

`npm run dev` (API http://localhost:5000, web http://localhost:5173). IntelliJ: **2 API dev** and **3 Web dev**.

## API summary (`/api/v1`)

| Method and path                                       | Access                    | Result                                                                                                |
| ----------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------- |
| `POST /auth/register`                                 | public                    | 201 `{data:{user}}`; 400 validation; 409 `REGISTRATION_CONFLICT`; 422 `BATCH_NOT_FOUND`               |
| `POST /auth/login`                                    | public                    | 200 `{data:{user}}` + cookie; 401 `INVALID_CREDENTIALS`; 403 `ACCOUNT_REJECTED` / `ACCOUNT_SUSPENDED` |
| `POST /auth/logout`                                   | any                       | 200 `{data:{loggedOut:true}}`, session deleted, cookie cleared                                        |
| `POST /auth/forgot-password`                          | public                    | always 200 with a neutral message                                                                     |
| `POST /auth/reset-password`                           | public                    | 200; 400 `INVALID_RESET_TOKEN` (invalid, expired, used or superseded)                                 |
| `GET /me`                                             | signed in (also PENDING)  | user, `roles`, `pendingRoles`, `permissions`, `profile`                                               |
| `GET /admin/users?status&accountType&q&page&pageSize` | `account.approve` (Admin) | `{data:[...], meta}`                                                                                  |
| `GET /admin/users/:userId`                            | Admin                     | one user with profile                                                                                 |
| `POST /admin/users/:userId/approve` `{roles?}`        | Admin                     | 200; 409 `ACCOUNT_NOT_PENDING`; 422 `SELF_APPROVAL_FORBIDDEN`                                         |
| `POST /admin/users/:userId/reject` `{reason}`         | Admin                     | 200                                                                                                   |
| `POST /admin/users/:userId/revoke` `{reason}`         | Admin                     | 200; 422 `SELF_REVOKE_FORBIDDEN` / `LAST_ADMIN`                                                       |

Other errors: 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 403 `ACCOUNT_PENDING`, 403 `CSRF_REJECTED`, 429 `TOO_MANY_REQUESTS`. All use `{error:{code,message,details?,requestId}}`.

## Postman

1. Import both files from `postman/` and select the environment **SPL Hub - Local**.
2. Create the admin exactly as in the environment (`admin@iit.test` / `Admin-pass-2026`) or edit `adminEmail` / `adminPassword`.
3. Run the collection folder by folder (Collection Runner), **Health check, A, B, C, D**. Postman keeps the `spl.sid` cookie automatically. The collection adds the `X-Requested-With: spl-hub` header itself; when building your own requests, add it to every POST.
4. Folder D prints the reset link in the API console (`[DEV MAIL] ... token=XXXX`). Paste the `token` value into the environment variable `resetToken`, then run folder **E**.
5. Re-running within 15 minutes may hit `429`; restart the API to clear the in-memory counters.

Example requests (curl, cookie jar in `jar.txt`):

```bash
H='X-Requested-With: spl-hub'; J='Content-Type: application/json'; B=http://localhost:5000/api/v1
curl -X POST $B/auth/register -H "$H" -H "$J" -d '{"accountType":"FACULTY","fullName":"Dr Rahman","email":"rahman@iit.test","password":"Passw0rd-123","facultyRole":"BOTH","designation":"Professor"}'
curl -c jar.txt -X POST $B/auth/login -H "$H" -H "$J" -d '{"email":"admin@iit.test","password":"Admin-pass-2026"}'
curl -b jar.txt "$B/admin/users?status=PENDING"
curl -b jar.txt -X POST $B/admin/users/2/approve -H "$H" -H "$J" -d '{"roles":["SUPERVISOR","EXAMINER"]}'
curl -b jar.txt $B/me
curl -b jar.txt -X POST $B/auth/logout -H "$H"
```

(PowerShell: use `curl.exe` and single-quoted JSON with escaped inner quotes, or use Postman.)

## Step-by-step flow tests (UI, http://localhost:5173)

1. **Student registration and login:** Register > Account type Student, roll `1234`, batch `16`, password `Passw0rd-123`. Expect redirect to Sign in with "Account created". Sign in: you land on **My profile** (roles: Student). The sidebar has no admin items; opening `/admin/users` shows **Access denied**.
2. **Duplicate email:** register the same email again. Expect "An account with these details already exists..." (409).
3. **Faculty request:** Register > Faculty > role **Both**, designation. Expect "Request received" (Pending). Sign in: you are held on **Awaiting approval** and every other URL redirects there. `GET /me` shows `permissions: []`.
4. **Admin approval:** sign out, sign in as the Admin: you land on **Users & Approvals** (filter Pending). **Review** the faculty request, untick Examiner if you want Supervisor only, press **Approve**. Toast "Account approved".
5. **Approved faculty:** sign in as the faculty: **My profile** shows Status Active and the granted roles. `/admin/users` is Access denied.
6. **Rejection:** register another Faculty, as Admin enter a reason (5+ chars) and **Reject request**. Signing in as that user shows "Your account request was rejected: <reason>" only with the correct password.
7. **Revoke:** Admin > filter Active > Review a faculty > reason > **Revoke access**. The faculty's open session stops working at once; signing in says the account is suspended.
8. **Logout:** **Sign out** returns to Sign in; Back-button navigation to a protected page redirects to Sign in.
9. **Forgot password:** Sign in > Forgot password > enter the email. The page always says a link was sent. Copy the link from the API console (`[DEV MAIL]`), open it, set a new password (the link works once; opening it again says it is invalid). All older sessions are ended and the old password stops working.
10. **Rate limit:** enter a wrong password 10+ times: further attempts return 429.

## Tests and expected results

```bash
cd backend
npm test            # no database needed
npm run test:db     # also runs the DB integration tests (MySQL must be running and migrated; IntelliJ: 8 Backend DB tests)
cd ../frontend && npm test
```

| Command                                                 | Expected                                          |
| ------------------------------------------------------- | ------------------------------------------------- |
| `npm test` (backend)                                    | 3 suites passed, 2 skipped; 29 passed, 26 skipped |
| `npm run test:db` (backend)                             | 5 suites passed; **55 passed**                    |
| `npm test` (frontend)                                   | 2 files, **20 passed**                            |
| `npm run lint`, `npm run format:check`, `npm run build` | no errors                                         |

The DB tests cover: registration (student, faculty Both, admin request, duplicates, unknown batch), login (generic errors, cookie flags, fresh session id, pending/rejected/suspended), logout, `/me`, role and permission denial, approve / partial approve / reject / revoke, immediate effect of status changes, forgot/reset (single use, expiry, superseded token, sessions ended), and the first-Admin bootstrap.

## Production notes

- Set `NODE_ENV=production`, `SESSION_SECRET` (32+ chars), `APP_URL`, `CORS_ORIGIN`; cookies become `Secure` automatically (HTTPS required).
- Web and API on different sites (Vercel + Render): set `COOKIE_SAME_SITE=none`. Prefer one parent domain with `COOKIE_DOMAIN` and keep `lax`.
- The reset link cannot be delivered until an email channel is decided (OD-22). Until then an Admin cannot help users by email; decide OD-22 before production use.

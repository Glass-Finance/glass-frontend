# Authentication

## Current behavior

Authentication is coordinated by `AuthContext` and `src/services/authService.js`. Password, passwordless OTP, Google OAuth, registration, email verification, optional phone add/update (post-signup), password reset, and TOTP endpoints are called through the shared Axios client.

**Sign-in product rule (current):** the sign-in UI accepts an **email or phone number** in a single identifier field (password and OTP tabs); `"@"` selects email, anything else is phone-validated. Backend login APIs accept both shapes (`{ email }` XOR `{ phoneNumber }`). Phone is optional at registration and is **added later** in Settings with first-time copy **“Add…”**, not “Verify…” — see [`account-verification.md`](account-verification.md).

By default, successful sessions store `accessToken`, `refreshToken`, basic user identifiers, and the serialized user snapshot in browser `localStorage`, plus a monotonic session epoch (`glass_session_epoch`). The Axios request interceptor sends the access token as a Bearer token. A `401` response triggers a refresh-token request that is single-flight in-tab and lease-elected cross-tab.

Cookie authentication is implemented behind `VITE_COOKIE_AUTH=true` and remains disabled by default. In that mode, the client uses the same-origin `/api/v1` proxy, asks session-issuing auth requests for `cookieAuth: true`, sends credentials without a Bearer header, and relies on backend-managed HttpOnly access/refresh cookies. JavaScript stores a cookie-session marker and user snapshot, not the authentication tokens. Axios reads the accessible `XSRF-TOKEN` cookie and sends `X-XSRF-TOKEN`; if refresh reports a recognized CSRF failure, the client bootstraps a new token from `/auth/csrf` and retries once with the same refresh idempotency key.

Refresh coordination still uses a localStorage lease, which is an election rather than a lock: storage writes are not atomic across tabs. Each persisted session has a secure refresh-operation key reused across retries and tabs, and the backend serializes rotation and supports a 60-second same-key recovery window. A narrow first-use key/lease race remains for old sessions without an operation key; enabling cookie mode also requires existing bearer sessions to sign in again. Refreshes verify the session epoch before applying results, so a logout that wins the race is never undone. A transient or unverifiable cookie refresh preserves the local marker; a definitive refresh 401 clears the session. `beginAuthGrace` only suppresses redirect/clear behavior briefly; it does not establish that a session is valid.

A newly persisted session never inherits a token from a previous one: `persistSession()` treats an absent token in an auth response as a real absence and clears it, rather than leaving the previous account's token in place. Every session-bearing auth response carries both tokens, so an absent one means the backend did not issue it.

The context restores a session on startup, clears React Query caches on login/logout, and listens for access-token removal in another browser tab. Short-lived invite, redirect, and verification state uses `sessionStorage` where the relevant flow requires it.

## Cookie-auth rollout gate

Do not enable `VITE_COOKIE_AUTH` in production until staging has verified all of the following:

- The frontend-origin `/api/v1` proxy reaches the intended backend for production, staging and preview deployments, and preserves the expected `Origin`, client IP and forwarded-IP behavior used by authentication rate limits.
- HTTPS `Secure` cookies are accepted at the app origin; the access cookie, refresh-cookie path, and readable CSRF cookie work across reloads.
- Registration/login/MFA, CSRF bootstrap and recovery, protected writes, bounded refresh retries, logout, and cross-tab session changes all behave as expected.
- Refresh replay with the same idempotency key recovers safely; a genuinely different-key reuse still revokes the family.
- Realtime tickets and active streams close on logout, including streams connected to another backend instance.

The Vercel and Vite rewrites are configuration groundwork, not evidence that these deployment properties have been validated. Keep the flag off until the staging acceptance checks pass. The cookie-mode marker is not authentication proof: startup always verifies the session through the backend. A request to `/realtime/ticket` also requires a family-bound access token; a pre-migration token may need refresh or a new sign-in first.

## Verified backend contracts (Sprint 3 full-stack audit)

Request/response shapes below were read from the Spring Boot backend (`AuthController`, `model/request/*`, `AuthServiceImpl`, `UserServiceImpl`, Flyway seed `V2__seed_default_data.sql`), not inferred from the frontend.

### Platform roles

Backend roles are database rows (`core.platform_roles`), not an enum: `USER`, `SUPER_ADMIN`, `OPERATIONS_ADMIN`, `COMPLIANCE_ADMIN`, `SUPPORT_AGENT`, `READ_ONLY_ANALYST`. Backend authorization is **permission-based** (`@PreAuthorize("hasAuthority('…')")`), never role-name-based. Full admin-shell access on the frontend is the exact set `SUPER_ADMIN`, `OPERATIONS_ADMIN`, `COMPLIANCE_ADMIN` (`isPlatformAdminRole`). `SUPPORT_AGENT` and `READ_ONLY_ANALYST` are legitimate platform roles whose frontend destination is deferred product behavior — they route via the standard non-admin fallback today. Frontend guards are UX protection only; backend permissions remain authoritative.

### Community roles

Backend role codes (`core.community_roles`): `COMMUNITY_OWNER`, `COMMUNITY_ADMIN`, `TREASURER`, `COLLECTIONS_OFFICER`, `VIEWER`, `COMMUNITY_MEMBER`. Membership payloads (`memberRole`/`roleCode`) always carry the canonical code; `owned` is computed server-side as `roleCode == COMMUNITY_OWNER`. There is no `MANAGER` role. Frontend matching is exact (`roleKeyword` lookup table); unknown codes fail closed. Dashboard access ⟺ `owned === true` or code ∈ `{COMMUNITY_OWNER, COMMUNITY_ADMIN}` (`isCommunityAdmin`).

### Passwords

`PATCH /api/v1/user/password` requires `{ oldPassword, newPassword, confirmPassword }` — all three, with old-password verification and new/confirm equality enforced server-side. `POST /auth/password/reset` requires `{ identifier, token, newPassword, confirmPassword }` with server-side equality and full refresh-token revocation on success. `POST /auth/register` has **no** `confirmPassword` field.

### Registration and invites

`POST /auth/register` accepts `firstName`, `lastName`, `email`, `password`, **`emailConfirmToken` (required)**, optional `phoneNumber` (+ required `phoneConfirmToken` when present), optional `phoneRegion`. Registration is **verify-then-create**: the address must be proven first (`POST /auth/email/request-otp` → `POST /auth/email/verify-otp` → `confirmToken`), and without that token the backend answers **400 "Email must be verified"**. On success it returns the account's full authentication (tokens, or cookies when `cookieAuth` is true) — there is no activation step afterwards. The **frontend registration flow does not collect phone** (email-first); an empty phone is the normal case. Phone can be added after sign-in via Settings. It has no `inviteToken`, role, or community fields — extra fields are ignored. Invites are email-bound server-side and accepted via `PATCH /communities/invites/{inviteId}/accept`; `POST /auth/google` accepts only `{ clientToken }`, so Google sign-in during an invite flow falls back to manual acceptance on `/member/invites`. The `?token=` invite value is kept client-side until the post-auth flow completes and is never transmitted. Duplicate-email registration returns HTTP 400 ("Email is already registered"), never 409 — and the same 400 is what `POST /auth/email/request-otp` returns for a verified account, so the duplicate surfaces on the email step, before the profile form.

### Phone region

`phoneRegion` is optional everywhere, must be an ISO 3166-1 two-letter code when present, and defaults to `NG` server-side. E.164 (`+…`) input parses independently of region, so the frontend safely omits it; national-format numbers would be interpreted under the given/default region.

### Verification codes — who sends them, and who reports a failed send

There is no single "send me a code" endpoint, and **which endpoint sends depends on the flow**:

| Flow                        | Endpoint                         | Who asks for it                                                                                                                                                                                                                                   |
| --------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registration (email code)   | `POST /auth/email/request-otp`   | The frontend, from the email form, **before** the account exists. This only proves control of the address; it creates nothing. A verified account gets 400 "Email is already registered" here.                                                    |
| Registration (email verify) | `POST /auth/email/verify-otp`    | The frontend. Returns `{ confirmToken, expiresAt }`; `confirmToken` is the `emailConfirmToken` `register()` requires. The field is `token`, not `otp`.                                                                                            |
| Registration resend         | `POST /auth/email/request-otp`   | The frontend, again — the same endpoint that sent the first code.                                                                                                                                                                                 |
| Passwordless sign-in        | `POST /auth/otp/request`         | The frontend. Email or SMS depending on which identifier is supplied.                                                                                                                                                                             |
| Pre-registration phone      | `POST /auth/phone/request-otp`   | The frontend.                                                                                                                                                                                                                                     |
| _Legacy_ activation         | `POST /auth/verify` / `…/resend` | Deprecated in Swagger and **not used by new sign-ups**. Retained for accounts created before verify-then-create existed: a pending registration remembered in `glass_pending_member_verification` can still activate this way (Join's `StepOTP`). |

Because the code is requested by the frontend on the email step, a refused send is reported _there_ — the person is not navigated to a code screen for a mail that was never dispatched. The code screen still says **“Check Your Email”** rather than asserting delivery, and Resend is a first-class action whose own result _is_ reported.

`src/hooks/useOtpSend.js` is the one owner of "ask the backend to send me a code" across the OTP surfaces:

- a failed send is **toasted** and shown inline (it used to be `silent`, so a refusal looked exactly like a slow send);
- a `429` is honoured through its `Retry-After` header — the resend action stays locked for exactly as long as the server asked;
- the screen reports **what actually happened**: “Sending a code to…”, “Enter the 6-digit code sent to…”, or “We couldn't send a code to…”. A failed _resend_ after a code already went out is worded differently from a send that never happened, because the person may already be holding a working code.

**Backend caveat — the auth limiters are per-IP.** Measured against the live API (2026-10-21): `POST /auth/otp/request` allows 3 requests per window per IP, `POST /auth/verify/resend` 5, and `POST /auth/register` draws on the same kind of shared per-IP pool (the 10th call inside a couple of seconds was refused). Each answers `429` with `Retry-After`. A phone on mobile data shares one public IP with every other subscriber behind the same carrier NAT, so a signup can be refused for reasons that have nothing to do with the person tapping. `POST /auth/phone/request-otp` is already keyed **per number** (see its OpenAPI description) — the login/resend/register limiters should be keyed per identifier (email/phone) for the same reason. Until they are, the frontend's job is to make the refusal visible and actionable, which it now does.

A `429` is also the one 4xx that `src/utils/monitoring.js` reports to Sentry: it is a statement about our capacity, not about what the person typed, and a silently rate-limited signup is otherwise invisible in production.

## Remaining security considerations

Cookie authentication reduces persistent-token exposure but does not protect against active same-origin script execution. Keep CSRF validation enabled for cookie-authenticated writes, continue to treat backend authorization as authoritative, and do not treat cached user state or auth-grace windows as proof of authentication.

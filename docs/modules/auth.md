# Hair Avenue — Authentication & Access Control Module (`auth`)

## Overview

The Authentication & Access Control module establishes the core security foundation of the Hair Avenue Salon Management System. It implements identity verification, session lifecycle management, role-based authorization (RBAC), security audit tracking, and brute-force protection across the backend (NestJS + Prisma + PostgreSQL) and frontend (React + TanStack Query + Tailwind).

---

## Architectural Principles & Invariants

1. **Argon2id Hashing:**
   - Password hashes are computed using Argon2id with memory cost 65,536 KiB (64 MB), 3 iterations, and parallelism of 4.
   - Verification uses timing-safe comparison to prevent side-channel leaks.

2. **Dual-Token Session Lifecycle & Concurrency-Safe Rotation:**
   - **Access Token:** Short-lived JWT (15 minutes expiry) signed using HMAC-SHA256. Carries user ID, username, email, and array of assigned roles.
   - **Refresh Token:** High-entropy cryptographic token (32 bytes) stored as a SHA-256 hash in `RefreshSession` table with 7-day lifespan. Delivered to clients via `HttpOnly`, `SameSite=lax` secure cookie.
   - **Atomic Rotation & Replay Detection:** Session rotation executes an atomic conditional update (`updateMany` where `isRevoked = false AND replacedByTokenHash IS NULL`). If concurrent requests present the same token or if a revoked token is presented, replay detection triggers immediate revocation of all active sessions for that account.

3. **Instant Access Cutoff on Deactivation:**
   - In addition to revoking all refresh sessions when a user is deactivated, `JwtAuthGuard` queries the database on each authenticated request to ensure `user.isActive === true`. Stale access tokens cannot bypass deactivation.

4. **Self-Lockout & Last-Admin Safeguards:**
   - Administrative users are strictly prevented from deactivating their own account or removing their own roles.
   - The system validates that at least one other active `ADMIN` account remains before allowing deactivation or role revocation.

5. **Backend-Enforced Mandatory First-Login Password Change:**
   - Accounts created with temporary passwords, administratively reset, or bootstrapped carry `isPasswordChangeRequired = true`.
   - `JwtAuthGuard` intercepts requests from users with pending password changes, returning `403 Forbidden` on all standard business endpoints.
   - Only routes annotated with `@AllowPendingPasswordChange()` (`/api/v1/auth/change-password`, `/api/v1/auth/me`, `/api/v1/auth/logout`) remain accessible.
   - The frontend renders an unclosable `RequirePasswordChangeView` barrier blocking all navigation until credentials are submitted.

6. **Dynamic RBAC & Inactive Role Permission Invariant:**
   - Administrators can define custom roles and configure permission boundaries dynamically from the system catalog.
   - When a role is deactivated (`isActive: false`), `JwtAuthGuard` immediately filters it out from effective permissions on the user's next request, terminating access without deleting the user's role assignment.
   - Protected system invariants ensure default system roles (`ADMIN`, `MANAGER`, `CASHIER`, `STOCK_KEEPER`, `HAIRDRESSER`) cannot be deleted, renamed, or deactivated.

7. **Brute-Force Rate Limiting:**
   - Backed by `@nestjs/throttler`, `/api/v1/auth/login` enforces a rate limit of 5 attempts per minute per IP address.
   - Reverse-proxy hop trust is enabled in production (`trust proxy: 1`) to ensure client IP resolution cannot be spoofed via raw `X-Forwarded-For`.

8. **Production Configuration Invariants:**
   - In `production`, `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` must be set, must not equal development defaults, must be distinct keys, and must each be at least 32 characters in length.
   - `CORS_ORIGIN` cannot permit wildcards or localhost in production.
   - `BOOTSTRAP_ADMIN_PASSWORD` is required in production secrets prior to initial database seed.

9. **Security Audit Logging with Recursive Redaction:**
   - All critical authentication events (`LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `PASSWORD_CHANGE`, `PASSWORD_RESET`, `USER_CREATED`, `USER_UPDATED`, `USER_STATUS_TOGGLED`, `USER_ROLES_UPDATED`, `TOKEN_REPLAY_DETECTED`, `ADMIN_PASSWORD_ROTATED`) are persistently logged in `SecurityAuditEvent`.
   - Audit details undergo recursive sanitization, redacting keys containing `password`, `hash`, `token`, `secret`, `pin`, `authorization`, or `cookie`.

---

## Role & Permission Matrix

The system seeds 5 core operational roles and 13 granular permissions:

| Permission Code | Description | ADMIN | MANAGER | CASHIER | STOCK_KEEPER | HAIRDRESSER |
|---|---|:---:|:---:|:---:|:---:|:---:|
| `users:read` | View staff user accounts | Yes | Yes | No | No | No |
| `users:create` | Provision new staff accounts | Yes | No | No | No | No |
| `users:update` | Modify staff profiles & roles | Yes | No | No | No | No |
| `users:reset-password` | Administratively reset user passwords | Yes | No | No | No | No |
| `pos:checkout` | Process billing & tenders | Yes | Yes | Yes | No | No |
| `pos:approve-transfer` | Authorize bank transfer payments | Yes | Yes | No | No | No |
| `inventory:read` | View retail stock & catalogs | Yes | Yes | Yes | Yes | No |
| `inventory:receive` | Receive goods receipt notes (GRN) | Yes | Yes | No | Yes | No |
| `inventory:manage` | Edit retail products & prices | Yes | Yes | No | Yes | No |
| `services:manage` | Manage section service catalogs | Yes | Yes | No | No | No |
| `customers:manage` | Manage customer records & history | Yes | Yes | Yes | No | No |
| `reports:view` | Access financial & operational reports | Yes | Yes | No | No | No |
| `audit:read` | View system security audit logs | Yes | No | No | No | No |

*Note: The `ADMIN` role inherently bypasses granular permission checks across all controllers and UI guards.*

---

## Database Models (`apps/api/prisma/schema/auth.prisma`)

- **`UserAccount`**: Stores core user identity (`id`, `username`, `email`, `passwordHash`, `fullName`, `isActive`, `isPasswordChangeRequired`, `employeeId` reserved for future employee link).
- **`Role`**: Predefined system and custom roles (`id`, `name`, `description`, `isSystem`, `isActive`).
- **`Permission`**: Granular functional access tokens with module grouping (`code`, `name`, `description`, `module`).
- **`UserRole`**: Join table mapping users to roles.
- **`RolePermission`**: Join table mapping roles to permissions.
- **`RefreshSession`**: Active refresh sessions with SHA-256 token hash, client IP, user agent, expiration date, and rotation link.
- **`SecurityAuditEvent`**: Audit trail recording actor, action, target, IP address, and recursively sanitized metadata.

---

## API Endpoints

### Authentication (`/api/v1/auth`)
- `POST /login` — Authenticate credentials; sets refresh cookie and returns JWT access token + user details (throttled).
- `POST /refresh` — Rotate refresh token cookie and issue new access token (concurrency-safe, throttled).
- `POST /logout` — Invalidate current refresh token session and clear cookie.
- `POST /logout-all` — Revoke all active refresh sessions for the authenticated user.
- `GET /me` — Retrieve active user profile, roles, and effective permission codes (`@AllowPendingPasswordChange`).
- `POST /change-password` — Change password for authenticated user (requires current password; clears `isPasswordChangeRequired`; `@AllowPendingPasswordChange`).

### Users & Access (`/api/v1/users`)
- `GET /` — List user accounts with search (`search`), role filter (`role`), status filter (`isActive`), and pagination (`page`, `limit`). Requires `users.read`.
- `POST /` — Provision a new staff account with initial roles (sets `isPasswordChangeRequired = true`). Requires `users.create`.
- `GET /:id` — Retrieve full profile of a user. Requires `users.read`.
- `PATCH /:id` — Update profile details (full name, email). Requires `users.update`.
- `PATCH /:id/status` — Toggle active/inactive status with immediate session revocation. Requires `users.update`.
- `POST /:id/roles` — Assign roles to user account. Requires `roles.assign` / `users.manage_roles`.
- `POST /:id/reset-password` — Administratively set new password for a user (sets `isPasswordChangeRequired = true`). Requires `users.reset_password`.

### Dynamic Roles & Permissions (`/api/v1/roles`)
- `GET /` — List all roles with assigned user count and mapped permissions (filters: `search`, `isActive`). Requires `roles.read`.
- `GET /permissions` — Retrieve system permission catalog grouped by module. Requires `roles.read`.
- `POST /` — Provision a new custom role with initial permissions. Requires `roles.create`.
- `GET /:id` — Retrieve full role details including assigned staff accounts. Requires `roles.read`.
- `PATCH /:id` — Update role description or name (system roles protected from renaming). Requires `roles.update`.
- `PATCH /:id/status` — Activate or deactivate custom role (system roles protected from deactivation). Requires `roles.update`.
- `POST /:id/permissions` — Atomically assign catalog permissions to a role. Requires `roles.manage_permissions`.
- `DELETE /:id` — Delete custom role (prohibited if users assigned or if system role). Requires `roles.update`.

### Security Audit (`/api/v1/audit`)
- `GET /security-events` — View paginated security audit events. Requires `audit.read`.

---

## CLI Utilities

- **Admin Password Rotation Utility:**
  ```bash
  pnpm --filter api admin:rotate-password --username=admin
  ```
  Interactively prompts for a new password (or reads from `NEW_ADMIN_PASSWORD`), validates complexity, hashes with Argon2id, revokes all sessions for that admin, logs an audit event, and avoids printing the password to logs.

---

## Frontend Architecture

- **`AuthContext` (`apps/web/src/features/auth/context/AuthContext.tsx`)**: Global React context managing `user`, `accessToken`, `isAuthenticated`, `isLoading`, `login`, and `logout`. Attempts silent session restoration on initial mount via `/refresh`.
- **`usePermission` hook (`apps/web/src/features/access-control/hooks/usePermission.ts`)**: Evaluates permissions for the active user, granting automatic access to `ADMIN` and normalizing dot/colon notation.
- **`PermissionGate` component (`apps/web/src/features/access-control/components/PermissionGate.tsx`)**: Conditional rendering wrapper using permissions.
- **`AuthGuard` component (`apps/web/src/features/auth/components/AuthGuard.tsx`)**: Protected route wrapper redirecting unauthenticated users to `/login`, unauthorized users to `/unauthorized`, and rendering `RequirePasswordChangeView` on pending first-login password change.
- **`RequirePasswordChangeView` (`apps/web/src/features/auth/components/RequirePasswordChangeView.tsx`)**: Unclosable password update barrier blocking access to all application views until temporary credentials are changed.
- **`UsersPage` & Components (`apps/web/src/features/users/`)**: Complete staff management interface supporting search, role filtering, status toggling, dialogs for user creation, detail editing, dynamic role assignment, and password reset.
- **`RolesPage` & Components (`apps/web/src/features/roles/`)**: Complete role and permission management interface supporting search, status/type filters, creation of custom roles (`CreateRoleDialog`), role editing (`EditRoleDialog`), interactive permission matrix grouped by domain module (`RolePermissionsDialog`), and assigned user inspection (`RoleDetailsDialog`).

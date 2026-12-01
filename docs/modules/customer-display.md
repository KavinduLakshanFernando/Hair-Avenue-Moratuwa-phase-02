# Hair Avenue — Dual-Screen Customer Display (REST + SSE)

## Overview

Supermarket-style customer check-in for a **Windows dual-monitor POS** where:
- **Chrome Profile A** runs cashier POS at `/pos` (authenticated JWT)
- **Chrome Profile B** runs customer display at `/customer-display` (persistent device credentials)

Cross-profile communication uses **REST for lookup/registration** and **Server-Sent Events (SSE)** for cashier notifications. No WebSocket, Socket.IO, BroadcastChannel, or HTTP polling loops.

## Pairing (one-time per profile)

1. Cashier opens pairing dialog from POS customer bar → 6-digit code (5 min TTL).
2. Customer screen (Profile B) opens `/customer-display` → enter code once.
3. Device receives `deviceId` + `deviceToken` stored in Profile B `localStorage`.
4. Pairing survives backend restarts (PostgreSQL `customer_display_devices`).

## Runtime Flow

1. Customer display always shows the mobile keypad.
2. Customer enters phone and taps **Confirm** → `POST /customer-display/identify` (device headers).
3. Backend normalizes phone and checks Customer Master.
4. **Existing customer:** no registration form; generic success message; `CUSTOMER_IDENTIFIED` counter event queued; cashier POS receives via SSE and auto-selects customer (with conflict confirmation if cart/customer already set).
5. **New customer:** registration form on customer display (prefilled phone, full name, DOB, privacy consent) → `POST /customer-display/register` creates via Customer Master duplicate rules → `CUSTOMER_REGISTERED` event → cashier auto-selects.
6. Display clears PII and returns to empty keypad after success.

## Cashier SSE

- `GET /customer-display/counter/:counterId/events/stream?branchId=MAIN` (Bearer JWT, `pos.access`)
- On connect: replays non-expired `PENDING` events, then live events via in-process hub.
- Events expire after **120s** if cashier offline (`EXPIRED` status).
- Auto-reconnect with backoff when stream drops (e.g. backend restart).

## Security

- Device token stored as SHA-256 hash; plain token only at pairing.
- Customer display has **no cashier JWT**; only `identify`, `register`, and `pair` public routes with device headers.
- Public identify response exposes **no customer profile** (outcome + message only).
- Registration requires explicit privacy consent; name/DOB cleared from UI after processing.
- Phone entry alone does **not** authorize loyalty or sensitive account actions.
- Rate limits on public identify/register/pair routes.
- Counter/branch isolation on device registry and counter events.
- Request idempotency via `requestId` on identify/register.

## Limitations

- Requires network access to the same Hair Avenue API from both Chrome profiles.
- SSE uses fetch + Authorization header (not cookie-only EventSource).
- Bank EFTPOS terminals are unaffected and separate.
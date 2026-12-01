# TASK-006 — Appointment Management & Scheduling

**Status:** DONE_VERIFIED  
**Depends on:** TASK-002, TASK-003, TASK-004, TASK-005  
**Goal:** Implement the complete internal staff Appointment Management and Scheduling system covering Calendar view, List view, multi-service bookings, eligible hairdresser assignment, PostgreSQL advisory-locked concurrency conflict prevention, status transitions, change history audit logs, and Customer Profile integration.

## 1. In Scope
- **Appointment Models & Migration (`apps/api/prisma/schema/appointments.prisma`):**
  - `Appointment`: UUID, atomic sequence code `appointmentNumber` (`APT-00001`), `customerId`, `sectionId`, `appointmentDate`, `startTime`, `endTime`, `totalDurationMinutes`, `status` (`BOOKED`, `CONFIRMED`, `CHECKED_IN`, `IN_SERVICE`, `COMPLETED`, `CANCELLED`, `NO_SHOW`), `notes`, `cancellationReason`, operator attribution.
  - `AppointmentService`: Normalized line item for multiple services per appointment. `serviceId`, `performerId` (eligible employee), `price` (historical snapshot), `durationMinutes`, `startTime`, `endTime`, `sequenceOrder`, `notes`.
  - `AppointmentHistory`: Complete audit record with `changeType` (`CREATED`, `RESCHEDULED`, `STATUS_CHANGED`, `DETAILS_UPDATED`, `CANCELLED`), `diff` (JSON), `reason`, `actionSummary`, operator ID, timestamp.
- **PostgreSQL Concurrency-Safe Conflict Engine:**
  - Transaction-level PostgreSQL advisory locking (`pg_advisory_xact_lock`) serialized on performing employee IDs.
  - Half-open interval overlap detection `[startTime, endTime)` across reserving statuses (`BOOKED`, `CONFIRMED`, `CHECKED_IN`, `IN_SERVICE`).
  - Supports back-to-back bookings (where next starts exactly when previous ends).
  - Clear conflict diagnostics identifying the busy hairdresser and overlapping appointment time.
- **Section & Service Validation:**
  - Enforce salon sections (`GENTS`, `LADIES`, `WEDDINGS`). Reject `RETAIL` merchandise.
  - Section -> Service Category -> Service hierarchy.
  - Explicit duration enforcement (service `durationMinutes` or operator override).
- **Hairdresser Eligibility & Assignment:**
  - Active employees with designations having `canPerformServices: true`.
  - Section assignment check: Performer must be actively assigned to the service's section via `EmployeeSectionAssignment`.
  - No employee login account required.
- **Status Lifecycle & Transitions:**
  - Validated transitions:
    - `BOOKED` -> `CONFIRMED`, `CHECKED_IN`, `CANCELLED`, `NO_SHOW`
    - `CONFIRMED` -> `CHECKED_IN`, `CANCELLED`, `NO_SHOW`
    - `CHECKED_IN` -> `IN_SERVICE`, `CANCELLED`
    - `IN_SERVICE` -> `COMPLETED`, `CANCELLED`
    - `COMPLETED`, `CANCELLED`, `NO_SHOW` are terminal.
  - Rescheduling allowed only in pre-service states (`BOOKED`, `CONFIRMED`).
  - Cancellation requires mandatory non-empty reason.
- **REST Endpoints (`/api/v1/appointments`):**
  - `GET /api/v1/appointments`: Filtered, paginated list.
  - `GET /api/v1/appointments/calendar`: Range-based calendar endpoint.
  - `GET /api/v1/appointments/:id`: Full details.
  - `POST /api/v1/appointments`: Create appointment.
  - `PATCH /api/v1/appointments/:id`: Update notes/services.
  - `PATCH /api/v1/appointments/:id/reschedule`: Reschedule appointment.
  - `PATCH /api/v1/appointments/:id/status`: Transition status.
  - `POST /api/v1/appointments/:id/cancel`: Cancel appointment.
  - `GET /api/v1/appointments/:id/history`: Audit log.
- **Dynamic RBAC Catalog & Seed:**
  - `appointments.read`, `appointments.create`, `appointments.update`, `appointments.reschedule`, `appointments.cancel`, `appointments.manage_status`, `appointments.view_history`.
- **Frontend Architecture (`apps/web/src/features/appointments/`):**
  - `AppointmentsPage`: Calendar View / List View toggle with summary KPIs.
  - `AppointmentCalendarView`: Day and Week views with date navigation, section & performer filters, status chips.
  - `AppointmentsTable`: Rich table with status filters, search, and action menus.
  - `AppointmentFormDialog`: Multi-service booking with `CustomerSearch`, inline customer registration dialog, section & service selection, eligible hairdresser filtering.
  - `AppointmentRescheduleDialog`: Date/time rescheduling with real-time conflict checking.
  - `AppointmentStatusDialog`: Status progression with valid target state choices.
  - `AppointmentCancelDialog`: Cancellation reason prompt.
  - `AppointmentDetailsDialog`: Full appointment breakdown, services, performer, notes, and audit history tab.
  - Navigation: `/appointments` route in `router.tsx` and `Sidebar.tsx`.
- **Customer Details Integration:**
  - Populate "Appointments" tab in `CustomerDetailsDialog.tsx` with live customer appointments.

## 2. Out of Scope
- Public customer self-booking portal or customer login credentials.
- Financial checkout, invoice issuance, cash drawer, and payment collection (Phase 4).
- Automatic invoice generation upon appointment creation.
- Commission and payroll calculations for hairdressers (Phase 7).
- Cancellation penalties, non-refundable deposits, or credit card pre-authorizations.
- SMS or WhatsApp automated notification campaigns.

## 3. Acceptance Criteria
- [x] Atomic sequence allocates formatted appointment numbers (`APT-00001`).
- [x] Concurrency-safe overlap prevention prevents double-booking the same hairdresser under parallel requests.
- [x] Back-to-back appointments for the same hairdresser are permitted without false-positive conflict errors.
- [x] Rescheduling recalculates intervals and verifies performer availability.
- [x] Status transitions obey the approved state machine.
- [x] Customer appointment tab displays real appointment history.
- [x] Automated tests cover unit, integration against PostgreSQL, Vitest components, and Playwright browser smoke test.

## 4. Verification Evidence
- **Backend Unit Tests:** 16/16 passed in `appointments.service.spec.ts` (102/102 total in API suite).
- **Backend E2E Tests:** 12/12 passed in `appointments.e2e-spec.ts` (75/75 total in e2e suite against PostgreSQL).
- **Frontend Unit Tests:** 4/4 passed in `appointments.test.tsx` (33/33 total in Vitest suite).
- **Frontend E2E Smoke Tests:** 6/6 passed in Playwright suite (including `appointments.smoke.spec.ts`).
- **TypeScript & Linting:** 0 type errors, 0 lint errors across workspace. Production build succeeded.

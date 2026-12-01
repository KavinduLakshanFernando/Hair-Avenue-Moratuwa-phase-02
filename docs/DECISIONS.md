# Architectural and Business Decision Log

This is not a list of coded features. Decisions are either **Confirmed**, **Proposed** or **Open**.

| ID | Status | Decision / question | Notes |
|---|---|---|---|
| D-001 | Confirmed | React frontend, NestJS backend, PostgreSQL database | User selected stack |
| D-002 | Confirmed | REST APIs, not GraphQL | OpenAPI/Swagger recommended |
| D-003 | Confirmed | One centralized POS and one physical drawer | Session owner cashier opens and closes |
| D-004 | Confirmed | Opening cash manually entered | No fixed float / forced carry forward |
| D-005 | Confirmed | Separate section bank accounts/card terminals | Retail routes to one chosen parent section |
| D-006 | Confirmed | Bank transfer needs manager PIN verification | Individual manager responsibility |
| D-007 | Confirmed (partially superseded for RETAIL) | Retail SKU barcode and quantity stock | **RETAIL** physical tracking superseded by D-029 (2026-11-25). **SALON_USE** and non-serialized behavior unchanged. Historical row preserved. |
| D-008 | Confirmed | Hairdresser is Employee | No duplicate employee master |
| D-009 | Confirmed | Sales Quotations excluded | Do not add |
| D-010 | Confirmed | Future payroll/commission/advances/loans/payslips | Exact policies not decided |
| D-011 | Confirmed | React + Vite + TypeScript and NestJS modular monolith | Finalized at foundation milestone |
| D-012 | Confirmed | Prisma, Orval, TanStack Query, shadcn/ui | Tooling locked at project foundation initialization |
| D-013 | Optional | Redis/BullMQ, WebSockets/SSE | Defer until justified |
| D-014 | Open | Card terminal brands and available SDK/ECR protocol | Hardware-specific |
| D-015 | Confirmed | Gents+Ladies combined cart; payment via billing section terminal; line-level revenue; internal clearing ledger | 2026-11-19 combined POS implementation |
| D-016 | Open | PO approval roles and supplier payment approval thresholds | Should be configurable if required |
| D-017 | Open | Commission calculation policy, payroll/statutory rules | Future phase |
| D-018 | Open | Retail financial account/terminal separately assignable vs one parent choice | Current baseline assumes one common parent |
| D-019 | Open | Detailed appointment availability/overlap policy | Define before appointments implementation |
| D-028 | Confirmed | Voucher management module: single-use paid & complimentary vouchers, manual serial numbers from preprinted physical voucher books (with sequential fallback), zero barcodes/QR, full payment confirmation before paid voucher activation, multiple vouchers per invoice, no partial balances or refunds, forfeiture on underspent bills, dual entry points (POS checkout and Voucher -> Create Invoice) using shared settlement engine, atomic advisory locking | 2026-11-20 Authorized Voucher Module Implementation |
| D-029 | **Confirmed** | Individual unit serialized **RETAIL** inventory (Code 128 `HA-RU-*` per physical unit) with hybrid Product SKU master; SALON_USE quantity-only; pilot-first migration; payment-aware reservations; label reprint recovery. SRS: `docs/srs/HAIR_AVENUE_SRS_AMENDMENT_D029.md`. ADR: `docs/retail-pos/D-029-SERIALIZED-RETAIL-INVENTORY.md` | 2026-11-25 Business owner approval; Phase 1 implementation started |

To record new decisions: add a dated row with rationale, owner and impact. Do not mark `Open` items as confirmed without an explicit business decision.

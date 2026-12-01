# POS Redesign Phase 3 + 4 Recovery Checkpoint

**Backup folder:** `.recovery-backups/20261117-145758-pos-redesign-phase3-4/`

## Pre-change snapshot
- Full `apps/web/src/features/pos/` tree
- `apps/web/test/pos.test.tsx`

## Phase 3 — Main POS layout
- 60/40 workspace grid (`POS_WORKSPACE_GRID`)
- Catalog: 4-column touch cards, retail products from API
- Cart: scrollable lines + payment; sticky footer totals + gold **Pay Now**
- Customer display bridge in cart panel
- Section picker + scoped catalog (phase 2 restored)

## Phase 4 — Employee assignment
- Per-line stylist dropdown (section-eligible)
- **Assign Same Employee to All Services** with intersection validation
- Retail lines skip performer requirement
- `utils/posEmployeeAssignment.ts` + `posEmployeeAssignment.test.ts`

## Restore
```powershell
Copy-Item -Recurse -Force ".recovery-backups/20261117-145758-pos-redesign-phase3-4/pos-feature/*" "apps/web/src/features/pos/"
Copy-Item -Force ".recovery-backups/20261117-145758-pos-redesign-phase3-4/pos.test.tsx" "apps/web/test/"
```
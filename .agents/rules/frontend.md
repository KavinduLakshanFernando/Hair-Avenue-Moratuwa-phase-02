---
trigger: model_decision
description: "Use when implementing or reviewing React, Vite, TypeScript, shadcn/ui, TanStack Query, Zustand, or Orval frontend code for Hair Avenue."
---
# React Frontend Rules

- Use `features/<domain>` for domain screens/forms/hooks; keep generic shadcn wrappers in `components/ui` and cross-feature generic widgets in `components/shared`.
- React Hook Form + Zod for complex forms. Reuse common currency/date/input components.
- TanStack Query for API server state; Zustand only for shared client state when necessary.
- Use generated Orval clients where available; never hand-edit generated code.
- Avoid direct Axios calls scattered across components. Route all server calls through the standard API client.
- Display loading, empty, error and no-permission states.
- Use stable accessible labels so Playwright tests can locate controls.

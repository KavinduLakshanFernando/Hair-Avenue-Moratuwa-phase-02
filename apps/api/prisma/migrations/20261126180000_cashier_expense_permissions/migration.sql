-- Ensure expense permissions exist and CASHIER / MANAGER roles can record expenses at POS.

INSERT INTO "permissions" ("id", "code", "name", "description", "module", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'expenses.read', 'View Expenses', 'View recorded salon operational expenses, breakdowns, and summaries', 'Expenses', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'expenses.create', 'Record Expense', 'Record salon operational expenses and cash drawer payouts', 'Expenses', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'expenses.categories.manage', 'Manage Expense Categories', 'Create, update, and manage operational expense categories', 'Expenses', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r.id, p.id
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r.name IN ('CASHIER', 'MANAGER', 'ADMIN')
  AND p.code IN ('expenses.read', 'expenses.create', 'expenses.categories.manage')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;
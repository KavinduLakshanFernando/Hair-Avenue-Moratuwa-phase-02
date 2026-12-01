-- Allow cashiers to correct performer attribution on issued invoice lines (with audit reason).

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r.id, p.id
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r.name IN ('CASHIER', 'ADMIN')
  AND p.code = 'invoices.correct_completed_employee'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;
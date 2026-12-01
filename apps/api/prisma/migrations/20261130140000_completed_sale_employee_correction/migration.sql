-- Completed sale employee correction permission (ADMIN only by default).

INSERT INTO "permissions" ("id", "code", "name", "description", "module", "created_at", "updated_at")
VALUES (
  gen_random_uuid(),
  'invoices.correct_completed_employee',
  'Correct Completed Sale Employee',
  'Change assigned performer on an issued invoice service line without altering financial settlement',
  'POS & Billing',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r.id, p.id
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r.name = 'ADMIN'
  AND p.code = 'invoices.correct_completed_employee'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;
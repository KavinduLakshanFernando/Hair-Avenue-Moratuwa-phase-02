-- Grant CASHIER role product_categories.read for POS retail catalog browsing (RBAC 403 fix).

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r.id, p.id
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r.name = 'CASHIER'
  AND p.code = 'product_categories.read'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;
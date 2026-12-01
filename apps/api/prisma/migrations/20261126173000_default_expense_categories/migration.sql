-- Default operational expense categories for cashier petty-cash recording
INSERT INTO "expense_categories" ("id", "code", "name", "description", "is_active", "created_at", "updated_at")
VALUES
  ('a1b2c3d4-e5f6-4789-a012-000000000001', 'PETTY_CASH', 'Petty Cash / Miscellaneous', 'Small cash payouts and miscellaneous operational costs', true, NOW(), NOW()),
  ('a1b2c3d4-e5f6-4789-a012-000000000002', 'REFRESHMENTS', 'Staff Refreshments', 'Tea, snacks, and staff refreshments', true, NOW(), NOW()),
  ('a1b2c3d4-e5f6-4789-a012-000000000003', 'SUPPLIES', 'Salon Supplies', 'Cleaning materials, consumables, and minor supplies', true, NOW(), NOW()),
  ('a1b2c3d4-e5f6-4789-a012-000000000004', 'MAINTENANCE', 'Repairs & Maintenance', 'Equipment repair and facility maintenance', true, NOW(), NOW()),
  ('a1b2c3d4-e5f6-4789-a012-000000000005', 'UTILITIES', 'Utilities', 'Electricity, water, internet, and utility bills', true, NOW(), NOW())
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "description" = EXCLUDED."description",
  "is_active" = true,
  "updated_at" = NOW();
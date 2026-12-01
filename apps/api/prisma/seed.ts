import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

const PERMISSIONS = [
  // User Management (colon and dot format)
  { code: 'users:read', name: 'View Users', description: 'View user accounts and profiles', module: 'identity' },
  { code: 'users.read', name: 'View Users', description: 'View user accounts and profiles', module: 'identity' },
  { code: 'users:create', name: 'Create Users', description: 'Create operational users', module: 'identity' },
  { code: 'users.create', name: 'Create Users', description: 'Create operational users', module: 'identity' },
  { code: 'users:update', name: 'Update Users', description: 'Update user profiles, activate/deactivate', module: 'identity' },
  { code: 'users.update', name: 'Update Users', description: 'Update user profiles, activate/deactivate', module: 'identity' },
  { code: 'users:reset-password', name: 'Reset Password', description: 'Perform administrative password resets', module: 'identity' },
  { code: 'users.reset_password', name: 'Reset Password', description: 'Perform administrative password resets', module: 'identity' },
  { code: 'users.manage_roles', name: 'Manage User Roles', description: 'Assign or revoke roles for users', module: 'identity' },
  // Roles & Permissions
  { code: 'roles:read', name: 'View Roles', description: 'View available roles and permission sets', module: 'identity' },
  { code: 'roles.read', name: 'View Roles', description: 'View available roles and permission sets', module: 'identity' },
  { code: 'roles:assign', name: 'Assign Roles', description: 'Assign or remove roles for users', module: 'identity' },
  { code: 'roles.create', name: 'Create Roles', description: 'Create custom operational roles', module: 'identity' },
  { code: 'roles.update', name: 'Update Roles', description: 'Update role details and status', module: 'identity' },
  { code: 'roles.manage_permissions', name: 'Manage Role Permissions', description: 'Assign or revoke permissions for custom roles', module: 'identity' },
  // Audit Logs
  { code: 'audit:read', name: 'View Audit Events', description: 'View security and operational audit trail', module: 'identity' },
  { code: 'audit.read', name: 'View Audit Events', description: 'View security and operational audit trail', module: 'identity' },
  // Employee Management
  { code: 'employees.read', name: 'View Employees', description: 'View central employee master, profiles, and designations', module: 'employees' },
  { code: 'employees.create', name: 'Create Employees', description: 'Register new employee records in the central employee master', module: 'employees' },
  { code: 'employees.update', name: 'Update Employees', description: 'Modify employee personal details, contacts, and section assignments', module: 'employees' },
  { code: 'employees.manage_status', name: 'Manage Employment Status', description: 'Activate or deactivate employee employment status', module: 'employees' },
  { code: 'employees.manage_designations', name: 'Manage Designations', description: 'Create and configure job designations and responsibilities', module: 'employees' },
  { code: 'employees.view_history', name: 'View Employee History', description: 'Inspect employee designation changes and employment history', module: 'employees' },
  // System Probes
  { code: 'system:health', name: 'View Health Probes', description: 'View API and database health status', module: 'system' },
  { code: 'system.health', name: 'View Health Probes', description: 'View API and database health status', module: 'system' },
  // Sections & Services Catalog
  { code: 'sections.read', name: 'View Sections', description: 'View business sections and operational configurations', module: 'Sections & Services' },
  { code: 'sections.manage', name: 'Manage Sections', description: 'Update business section details, status and descriptions', module: 'Sections & Services' },
  { code: 'service_categories.read', name: 'View Service Categories', description: 'View service categories within salon sections', module: 'Sections & Services' },
  { code: 'service_categories.create', name: 'Create Service Categories', description: 'Add new service category groups under business sections', module: 'Sections & Services' },
  { code: 'service_categories.update', name: 'Update Service Categories', description: 'Modify service category names and descriptions', module: 'Sections & Services' },
  { code: 'service_categories.manage_status', name: 'Manage Category Status', description: 'Activate or deactivate service categories', module: 'Sections & Services' },
  { code: 'services.read', name: 'View Services', description: 'View salon service catalog, section assignments and pricing', module: 'Sections & Services' },
  { code: 'services.create', name: 'Create Services', description: 'Register new salon services under section categories', module: 'Sections & Services' },
  { code: 'services.update', name: 'Update Services', description: 'Modify salon service details, descriptions and durations', module: 'Sections & Services' },
  { code: 'services.manage_status', name: 'Manage Service Status', description: 'Activate or deactivate salon services from catalog', module: 'Sections & Services' },
  { code: 'services.manage_prices', name: 'Manage Service Pricing', description: 'Adjust service base pricing and maintain price audit trail', module: 'Sections & Services' },
  // Customer Management
  { code: 'customers.read', name: 'View Customers', description: 'View customer records, profiles, and contact details', module: 'Customers' },
  { code: 'customers.lookup', name: 'Lookup Customers', description: 'Fast phone and name search for checkout and appointments', module: 'Customers' },
  { code: 'customers.create', name: 'Create Customers', description: 'Register new customer records in the central customer master', module: 'Customers' },
  { code: 'customers.update', name: 'Update Customers', description: 'Edit customer personal details, contact numbers, and preferences', module: 'Customers' },
  { code: 'customers.manage_status', name: 'Manage Customer Status', description: 'Activate or deactivate customer records', module: 'Customers' },
  { code: 'customers.view_history', name: 'View Customer History', description: 'View customer profile change history and audit trail', module: 'Customers' },
  // Appointment Management
  { code: 'appointments.read', name: 'View Appointments', description: 'View appointment calendar, daily/weekly schedules, and details', module: 'Appointments' },
  { code: 'appointments.create', name: 'Create Appointments', description: 'Schedule new client service appointments and assign performing stylists', module: 'Appointments' },
  { code: 'appointments.update', name: 'Update Appointments', description: 'Modify appointment details, notes, and service lines', module: 'Appointments' },
  { code: 'appointments.reschedule', name: 'Reschedule Appointments', description: 'Reschedule appointment dates, start times, and durations', module: 'Appointments' },
  { code: 'appointments.manage_status', name: 'Manage Appointment Status', description: 'Advance appointment lifecycle (check-in, in-service, complete)', module: 'Appointments' },
  { code: 'appointments.cancel', name: 'Cancel Appointments', description: 'Cancel client appointments with documented justification', module: 'Appointments' },
  { code: 'appointments.view_history', name: 'View Appointment History', description: 'Inspect appointment change logs, rescheduling records, and audit events', module: 'Appointments' },
  // Banking & Payment Routing
  { code: 'bank_accounts.read', name: 'View Bank Accounts', description: 'View salon bank accounts and masked numbers', module: 'Banking & Payment Routing' },
  { code: 'bank_accounts.create', name: 'Create Bank Accounts', description: 'Register new salon bank accounts', module: 'Banking & Payment Routing' },
  { code: 'bank_accounts.update', name: 'Update Bank Accounts', description: 'Modify bank account details and aliases', module: 'Banking & Payment Routing' },
  { code: 'bank_accounts.manage_status', name: 'Manage Bank Account Status', description: 'Activate, deactivate, or delete bank accounts', module: 'Banking & Payment Routing' },
  { code: 'card_terminals.read', name: 'View Card Terminals', description: 'View POS card machine terminals and configurations', module: 'Banking & Payment Routing' },
  { code: 'card_terminals.create', name: 'Create Card Terminals', description: 'Register physical card terminals and acquirer IDs', module: 'Banking & Payment Routing' },
  { code: 'card_terminals.update', name: 'Update Card Terminals', description: 'Modify card terminal settings and settlement accounts', module: 'Banking & Payment Routing' },
  { code: 'card_terminals.manage_status', name: 'Manage Card Terminal Status', description: 'Activate or deactivate card terminals', module: 'Banking & Payment Routing' },
  { code: 'payment_routing.read', name: 'View Payment Routing', description: 'Inspect section payment routing and Retail parent settings', module: 'Banking & Payment Routing' },
  { code: 'payment_routing.update', name: 'Manage Payment Routing', description: 'Configure section bank/terminal mappings and Retail parent routing', module: 'Banking & Payment Routing' },
  // Cash Drawer & Cashier Sessions
  { code: 'cash_drawer.read', name: 'View Cash Drawer', description: 'Inspect cash drawer session status, balance, and ledger', module: 'Cash Drawer' },
  { code: 'cash_drawer.open', name: 'Open Cash Drawer', description: 'Open a new daily cash drawer session with manual opening cash', module: 'Cash Drawer' },
  { code: 'cash_drawer.close', name: 'Close Cash Drawer', description: 'Perform standard closing and reconciliation of an active drawer session', module: 'Cash Drawer' },
  { code: 'cash_drawer.record_cash_in', name: 'Record Cash In', description: 'Record manual authorized physical cash additions to the drawer', module: 'Cash Drawer' },
  { code: 'cash_drawer.record_cash_out', name: 'Record Cash Out', description: 'Record manual authorized physical cash removals from the drawer', module: 'Cash Drawer' },
  { code: 'cash_drawer.cash_drop', name: 'Record Cash Drop', description: 'Transfer cash from drawer to safe or secure holding location', module: 'Cash Drawer' },
  { code: 'cash_drawer.view_history', name: 'View Cash Drawer History', description: 'View past cash drawer sessions and movement ledgers', module: 'Cash Drawer' },
  { code: 'cash_drawer.view_reconciliation', name: 'View Cash Reconciliation', description: 'View detailed closing cash reconciliation and discrepancy reports', module: 'Cash Drawer' },
  { code: 'cash_drawer.manager_override', name: 'Manager Cash Drawer Override', description: 'Emergency close another cashier\'s drawer session with audited justification', module: 'Cash Drawer' },
  // POS & Invoicing
  { code: 'pos.access', name: 'Access POS', description: 'Access cashier checkout and billing cart workspace', module: 'POS & Billing' },
  { code: 'invoices.read', name: 'View Invoices', description: 'View invoice directory, details, and customer billing history', module: 'POS & Billing' },
  { code: 'invoices.create', name: 'Create Invoices', description: 'Create POS service cart and draft invoices', module: 'POS & Billing' },
  { code: 'invoices.update_draft', name: 'Update Draft Invoices', description: 'Modify lines, customer selection, and performers on draft invoices', module: 'POS & Billing' },
  { code: 'invoices.issue', name: 'Issue Invoices', description: 'Finalize and issue draft invoices with sequential invoice numbers', module: 'POS & Billing' },
  { code: 'invoices.void', name: 'Void Invoices', description: 'Void issued invoices with documented justification reason', module: 'POS & Billing' },
  { code: 'invoices.view_history', name: 'View Invoice History', description: 'Inspect invoice lifecycle transitions and audit logs', module: 'POS & Billing' },
  { code: 'invoices.print', name: 'Print Invoices', description: 'Generate official printable customer invoices', module: 'POS & Billing' },
  {
    code: 'invoices.correct_completed_employee',
    name: 'Correct Completed Sale Employee',
    description: 'Change assigned performer on an issued invoice service line without altering financial settlement',
    module: 'POS & Billing',
  },
  // Payments & Settlement
  { code: 'payments.read', name: 'View Payments', description: 'View invoice payment transactions, receipts, and settlement history', module: 'Payments & Settlement' },
  { code: 'payments.collect_cash', name: 'Collect Cash Payments', description: 'Process cash payments against issued invoices linked to the active cash drawer', module: 'Payments & Settlement' },
  { code: 'payments.initiate_card', name: 'Initiate Card Payments', description: 'Initiate card payment settlements routed to section-assigned card terminals', module: 'Payments & Settlement' },
  { code: 'payments.confirm_card', name: 'Confirm Card Payments', description: 'Attest physical card terminal transaction approval reference and finalize card settlement', module: 'Payments & Settlement' },
  { code: 'payments.view_receipts', name: 'View Payment Receipts', description: 'Inspect official payment receipts and payment audit snapshots', module: 'Payments & Settlement' },
  { code: 'payments.print_receipts', name: 'Print Payment Receipts', description: 'Generate and print official salon payment receipt slips', module: 'Payments & Settlement' },
  { code: 'payments.view_history', name: 'View Payment History', description: 'View payment transaction audit trails and settlement history', module: 'Payments & Settlement' },
  { code: 'payments.initiate_bank_transfer', name: 'Initiate Bank Transfers', description: 'Record pending bank transfer payments routed to section bank accounts', module: 'Payments & Settlement' },
  { code: 'payments.read_bank_transfers', name: 'View Bank Transfers', description: 'View pending, approved, and rejected bank transfer verification queues', module: 'Payments & Settlement' },
  { code: 'payments.review_bank_transfers', name: 'Review Bank Transfers', description: 'Inspect customer bank transfer details, references, and supporting evidence', module: 'Payments & Settlement' },
  { code: 'payments.approve_bank_transfer', name: 'Approve Bank Transfers', description: 'Perform independent bank verification and approve bank transfers with private PIN', module: 'Payments & Settlement' },
  { code: 'payments.reject_bank_transfer', name: 'Reject Bank Transfers', description: 'Reject invalid or unverified bank transfers with mandatory reason and private PIN', module: 'Payments & Settlement' },
  { code: 'payments.view_bank_evidence', name: 'View Bank Transfer Evidence', description: 'Securely view or download supporting bank transfer deposit slips or receipt attachments', module: 'Payments & Settlement' },
  { code: 'payments.manage_own_approval_pin', name: 'Manage Own Approval PIN', description: 'Enroll and change personal private manager approval PIN', module: 'Payments & Settlement' },
  { code: 'payments.manage_pin_reset', name: 'Reset Manager Approval PINs', description: 'Administrative reset of another manager\'s approval PIN requiring re-enrollment', module: 'Payments & Settlement' },
  // Retail Inventory & Products
  { code: 'products.read', name: 'View Products', description: 'View retail products, SKUs, barcodes, and pricing details', module: 'Retail Inventory' },
  { code: 'products.create', name: 'Create Products', description: 'Register new retail products and SKUs in the catalog', module: 'Retail Inventory' },
  { code: 'products.update', name: 'Update Products', description: 'Modify retail product details, brand, barcode, and specifications', module: 'Retail Inventory' },
  { code: 'products.manage_status', name: 'Manage Product Status', description: 'Activate or deactivate retail products in the catalog', module: 'Retail Inventory' },
  { code: 'products.manage_prices', name: 'Manage Product Prices', description: 'Authorize and audit retail selling price adjustments', module: 'Retail Inventory' },
  { code: 'product_categories.read', name: 'View Product Categories', description: 'View retail product categories and classification hierarchy', module: 'Retail Inventory' },
  { code: 'product_categories.manage', name: 'Manage Product Categories', description: 'Create, edit, and toggle status of retail product categories', module: 'Retail Inventory' },
  { code: 'inventory.read', name: 'View Inventory', description: 'View retail SKU stock quantities, balances, and low-stock indicators', module: 'Retail Inventory' },
  { code: 'inventory.view_movements', name: 'View Inventory Movements', description: 'Inspect immutable stock ledger and movement history', module: 'Retail Inventory' },
  { code: 'inventory.opening_stock', name: 'Register Opening Stock', description: 'Perform authorized one-time initial stock registration for products', module: 'Retail Inventory' },
  { code: 'inventory.adjust', name: 'Adjust Stock', description: 'Record authorized manual stock increases and decreases with justification', module: 'Retail Inventory' },
  { code: 'inventory.stock_count', name: 'Reconcile Stock Count', description: 'Perform physical stock counts and post audited variance reconciliation', module: 'Retail Inventory' },
  { code: 'retail_units.read', name: 'View Serialized Units', description: 'Lookup retail unit barcodes and view unit stock metrics', module: 'Retail Inventory' },
  { code: 'retail_units.manage', name: 'Manage Serialized Units', description: 'Mint units in pilot mode and transition unit lifecycle with audit', module: 'Retail Inventory' },
  { code: 'opening_stock.read', name: 'View Opening Stock Entries', description: 'View serialized opening stock drafts and confirmed postings', module: 'Retail Inventory' },
  { code: 'opening_stock.create', name: 'Create Opening Stock Entries', description: 'Create draft opening stock entries for new RETAIL SKUs', module: 'Retail Inventory' },
  { code: 'opening_stock.confirm', name: 'Confirm Opening Stock Entries', description: 'Post opening stock and mint serialized units atomically', module: 'Retail Inventory' },
  { code: 'inventory.migrate_legacy.preview', name: 'Legacy Migration Preview', description: 'Review eligibility and create legacy stock migration preview batches', module: 'Retail Inventory' },
  { code: 'inventory.migrate_legacy.execute', name: 'Legacy Migration Execute', description: 'Authorize conversion of legacy quantity stock into serialized units', module: 'Retail Inventory' },
  { code: 'retail_brands.read', name: 'View Retail Brands', description: 'View brand master and codes for structured barcodes', module: 'Retail Inventory' },
  { code: 'retail_brands.manage', name: 'Manage Retail Brands', description: 'Create and update retail brands', module: 'Retail Inventory' },
  { code: 'quick_stock_receive.read', name: 'View Quick Stock Receive', description: 'View quick receive drafts and postings', module: 'Retail Inventory' },
  { code: 'quick_stock_receive.create', name: 'Create Quick Stock Receive', description: 'Create quick receive drafts after opening stock', module: 'Retail Inventory' },
  { code: 'quick_stock_receive.post', name: 'Post Quick Stock Receive', description: 'Post quick receive and mint units', module: 'Retail Inventory' },
  { code: 'retail_units.verify', name: 'Verify Unit Barcodes', description: 'Scan and verify physical unit labels', module: 'Retail Inventory' },
  { code: 'retail_barcodes.print', name: 'Print Unit Barcodes', description: 'Print and reprint Code 128 unit labels', module: 'Retail Inventory' },
  { code: 'inventory.view_cost', name: 'View Inventory Cost', description: 'View unit purchase cost snapshots', module: 'Retail Inventory' },
  // Future domain operations
  { code: 'services:read', name: 'View Services', description: 'View services and categories', module: 'services' },
  { code: 'pos:operate', name: 'Operate POS', description: 'Access cashier checkout and billing', module: 'pos' },
  { code: 'invoices.create', name: 'Create Invoices', description: 'Access cashier checkout and billing', module: 'pos' },
  { code: 'inventory:read', name: 'View Inventory', description: 'View product catalog and stock levels', module: 'inventory' },
  { code: 'inventory:manage', name: 'Manage Inventory', description: 'Perform stock adjustments and GRN receipts', module: 'inventory' },
  { code: 'inventory.manage', name: 'Manage Inventory', description: 'Perform stock adjustments and GRN receipts', module: 'inventory' },
  { code: 'reports:view', name: 'View Reports', description: 'Access management and operational reports', module: 'reports' },
  { code: 'reports.view', name: 'View Reports', description: 'Access management and operational reports', module: 'reports' },
  // Voucher Management
  { code: 'voucher.read', name: 'View Vouchers', description: 'View vouchers, details, status, and history', module: 'Vouchers' },
  { code: 'voucher.issue_paid', name: 'Issue Paid Voucher', description: 'Sell paid vouchers with cash, card, or bank transfer settlement', module: 'Vouchers' },
  { code: 'voucher.issue_free', name: 'Issue Free Voucher', description: 'Authorize complimentary salon gift and promotional vouchers', module: 'Vouchers' },
  { code: 'voucher.redeem', name: 'Redeem Voucher', description: 'Validate and redeem paid or complimentary vouchers at POS', module: 'Vouchers' },
  { code: 'voucher.print', name: 'Print Voucher', description: 'Print customer voucher slips', module: 'Vouchers' },
  { code: 'voucher.reprint', name: 'Reprint Voucher', description: 'Reprint previously issued voucher slips with audit logging', module: 'Vouchers' },
  { code: 'voucher.cancel', name: 'Cancel Voucher', description: 'Cancel unredeemed vouchers with documented justification', module: 'Vouchers' },
  { code: 'voucher.block', name: 'Block / Unblock Voucher', description: 'Temporarily block or unblock active vouchers from POS redemption', module: 'Vouchers' },
  { code: 'voucher.reissue', name: 'Reissue Voucher', description: 'Void and reissue replacement vouchers with allocated sequence number', module: 'Vouchers' },
  { code: 'voucher.view_history', name: 'View Voucher History', description: 'Inspect voucher lifecycle transitions and audit trail', module: 'Vouchers' },
  { code: 'voucher.view_reports', name: 'View Voucher Reports', description: 'Access voucher sales, liabilities, redemptions, and performance metrics', module: 'Vouchers' },
  { code: 'voucher.manage_settings', name: 'Manage Voucher Settings', description: 'Configure voucher policies, presets, minimum invoice rules, and validity', module: 'Vouchers' },
  { code: 'voucher.audit_view', name: 'View Voucher Audit', description: 'Inspect security audit events and failed lookup attempts for vouchers', module: 'Vouchers' },
  { code: 'voucher.approve_reversal', name: 'Approve Redemption Reversal', description: 'Authorize reversal of redeemed vouchers during invoice void/refund', module: 'Vouchers' },

  // Supplier Management & Accounts Payable
  { code: 'suppliers.read', name: 'View Suppliers', description: 'View supplier master directory, contact info, and profile details', module: 'Supplier Management' },
  { code: 'suppliers.create', name: 'Create Supplier', description: 'Register new suppliers with contact and credit terms', module: 'Supplier Management' },
  { code: 'suppliers.update', name: 'Update Supplier', description: 'Update supplier contact details, bank details, and credit terms', module: 'Supplier Management' },
  { code: 'suppliers.manage_status', name: 'Manage Supplier Status', description: 'Activate or deactivate supplier accounts', module: 'Supplier Management' },
  { code: 'suppliers.delete', name: 'Delete Supplier', description: 'Safely delete suppliers without linked financial history', module: 'Supplier Management' },
  { code: 'supplier_invoices.read', name: 'View Supplier Invoices', description: 'View supplier bills, outstanding liabilities, and aging reports', module: 'Supplier Management' },
  { code: 'supplier_invoices.create', name: 'Record Supplier Invoice', description: 'Record supplier bills and liability balances', module: 'Supplier Management' },
  { code: 'supplier_invoices.cancel', name: 'Cancel Supplier Invoice', description: 'Cancel unpaid supplier invoices with justification', module: 'Supplier Management' },
  { code: 'supplier_payments.read', name: 'View Supplier Payments', description: 'View supplier payment vouchers and settlement history', module: 'Supplier Management' },
  { code: 'supplier_payments.create', name: 'Record Supplier Payment', description: 'Disburse cash/bank settlements and allocate to open invoices', module: 'Supplier Management' },
  { code: 'supplier_payments.manage_cheque', name: 'Manage Cheque Lifecycle', description: 'Clear or mark supplier cheques as bounced', module: 'Supplier Management' },

  // Goods Received Notes (GRN) & Receiving
  { code: 'grn.read', name: 'View Goods Received Notes', description: 'View GRNs, received line items, and serialized unit barcodes', module: 'Purchasing & GRN' },
  { code: 'grn.create', name: 'Create Goods Received Notes', description: 'Draft and edit goods received notes with multi-product lines', module: 'Purchasing & GRN' },
  { code: 'grn.confirm', name: 'Confirm Goods Received Notes', description: 'Post GRNs, update inventory balances, and mint retail unit barcodes', module: 'Purchasing & GRN' },
  { code: 'grn.cancel', name: 'Cancel Goods Received Notes', description: 'Cancel draft goods received notes', module: 'Purchasing & GRN' },

  // Operational Expenses & Payouts
  { code: 'expenses.read', name: 'View Expenses', description: 'View recorded salon operational expenses, breakdowns, and summaries', module: 'Expenses' },
  { code: 'expenses.create', name: 'Record Expense', description: 'Record salon operational expenses and cash drawer payouts', module: 'Expenses' },
  { code: 'expenses.categories.manage', name: 'Manage Expense Categories', description: 'Create, update, and manage operational expense categories', module: 'Expenses' },
];

const ROLES = [
  { name: 'ADMIN', description: 'System Administrator with complete operational and configuration control' },
  { name: 'MANAGER', description: 'Salon Manager supervising operations, staff, and report analytics' },
  { name: 'CASHIER', description: 'POS Cashier handling service billing and cash drawer transactions' },
  { name: 'STOCK_KEEPER', description: 'Stock Keeper handling inventory movements, suppliers, and PO receipts' },
  { name: 'HAIRDRESSER', description: 'Salon Stylist with access to assigned services and customer workflows' },
];

const INITIAL_DESIGNATIONS = [
  { name: 'Hairdresser', description: 'Salon stylist providing hair care, cuts, coloring, and styling services', canPerformServices: true },
  { name: 'Senior Hairdresser', description: 'Senior stylist providing advanced styling, consultations, and VIP treatments', canPerformServices: true },
  { name: 'Cashier', description: 'Front-desk staff handling cashier checkout, receipts, and tender settlements', canPerformServices: false },
  { name: 'Manager', description: 'Floor and salon supervisor overseeing daily operations and staff', canPerformServices: false },
  { name: 'Stock Keeper', description: 'Inventory coordinator handling stock movements, supplier POs, and GRNs', canPerformServices: false },
];

const CANONICAL_SECTIONS = [
  { code: 'GENTS', name: 'Gents Section', description: "Men's hair, beard, grooming and barber services", isSystem: true },
  { code: 'LADIES', name: 'Ladies Section', description: "Women's hair styling, treatments and beauty services", isSystem: true },
  { code: 'WEDDINGS', name: 'Weddings Section', description: 'Bridal dressing, wedding packages and event styling', isSystem: true },
  { code: 'RETAIL', name: 'Retail Section', description: 'Salon retail hair care and cosmetic products catalog and sales', isSystem: true },
];

const ROLE_PERMISSIONS_MAP: Record<string, string[]> = {
  ADMIN: [
    'users:read', 'users.read',
    'users:create', 'users.create',
    'users:update', 'users.update',
    'users:reset-password', 'users.reset_password', 'users.manage_roles',
    'roles:read', 'roles.read', 'roles:assign', 'roles.create', 'roles.update', 'roles.manage_permissions',
    'audit:read', 'audit.read',
    'employees.read', 'employees.create', 'employees.update', 'employees.manage_status', 'employees.manage_designations', 'employees.view_history',
    'customers.read', 'customers.lookup', 'customers.create', 'customers.update', 'customers.manage_status', 'customers.view_history',
    'appointments.read', 'appointments.create', 'appointments.update', 'appointments.reschedule', 'appointments.manage_status', 'appointments.cancel', 'appointments.view_history',
    'bank_accounts.read', 'bank_accounts.create', 'bank_accounts.update', 'bank_accounts.manage_status',
    'card_terminals.read', 'card_terminals.create', 'card_terminals.update', 'card_terminals.manage_status',
    'payment_routing.read', 'payment_routing.update',
    'cash_drawer.read', 'cash_drawer.open', 'cash_drawer.close', 'cash_drawer.record_cash_in', 'cash_drawer.record_cash_out', 'cash_drawer.cash_drop', 'cash_drawer.view_history', 'cash_drawer.view_reconciliation', 'cash_drawer.manager_override',
    'sections.read', 'sections.manage',
    'service_categories.read', 'service_categories.create', 'service_categories.update', 'service_categories.manage_status',
    'services.read', 'services.create', 'services.update', 'services.manage_status', 'services.manage_prices',
    'system:health', 'system.health',
    'services:read',
    'pos:operate', 'invoices.create',
    'products.read', 'products.create', 'products.update', 'products.manage_status', 'products.manage_prices',
    'product_categories.read', 'product_categories.manage',
    'inventory.read', 'inventory.view_movements', 'inventory.opening_stock', 'inventory.adjust', 'inventory.stock_count',
    'opening_stock.read', 'opening_stock.create', 'opening_stock.confirm',
    'inventory.migrate_legacy.preview', 'inventory.migrate_legacy.execute',
    'retail_brands.read', 'retail_brands.manage',
    'quick_stock_receive.read', 'quick_stock_receive.create', 'quick_stock_receive.post',
    'retail_units.verify', 'retail_barcodes.print', 'inventory.view_cost',
    'grn.read', 'grn.create', 'grn.confirm', 'grn.cancel',
    'retail_units.read', 'retail_units.manage',
    'reports:view', 'reports.view',
    'suppliers.read', 'suppliers.create', 'suppliers.update', 'suppliers.manage_status', 'suppliers.delete',
    'supplier_invoices.read', 'supplier_invoices.create', 'supplier_invoices.cancel',
    'supplier_payments.read', 'supplier_payments.create', 'supplier_payments.manage_cheque',
    'grn.read', 'grn.create', 'grn.confirm', 'grn.cancel',
    'expenses.read', 'expenses.create', 'expenses.categories.manage',
  ],
  MANAGER: [
    'users:read', 'users.read',
    'roles:read', 'roles.read',
    'audit:read', 'audit.read',
    'employees.read', 'employees.view_history',
    'customers.read', 'customers.lookup', 'customers.create', 'customers.update', 'customers.manage_status', 'customers.view_history',
    'appointments.read', 'appointments.create', 'appointments.update', 'appointments.reschedule', 'appointments.manage_status', 'appointments.cancel', 'appointments.view_history',
    'bank_accounts.read', 'card_terminals.read', 'payment_routing.read',
    'cash_drawer.read', 'cash_drawer.open', 'cash_drawer.close', 'cash_drawer.cash_drop', 'cash_drawer.view_history', 'cash_drawer.view_reconciliation', 'cash_drawer.manager_override',
    'sections.read',
    'service_categories.read', 'service_categories.create', 'service_categories.update', 'service_categories.manage_status',
    'services.read', 'services.create', 'services.update', 'services.manage_status', 'services.manage_prices',
    'system:health', 'system.health',
    'services:read',
    'pos:operate', 'pos.access', 'invoices.read', 'invoices.create', 'invoices.update_draft', 'invoices.issue', 'invoices.void', 'invoices.view_history', 'invoices.print', 'invoices.correct_completed_employee',
    'payments.read', 'payments.collect_cash', 'payments.initiate_card', 'payments.confirm_card', 'payments.view_receipts', 'payments.print_receipts', 'payments.view_history',
    'payments.initiate_bank_transfer', 'payments.read_bank_transfers', 'payments.review_bank_transfers', 'payments.approve_bank_transfer', 'payments.reject_bank_transfer', 'payments.view_bank_evidence', 'payments.manage_own_approval_pin',
    'products.read', 'products.create', 'products.update', 'products.manage_status', 'products.manage_prices',
    'product_categories.read', 'product_categories.manage',
    'inventory.read', 'inventory.view_movements', 'inventory.opening_stock', 'inventory.adjust', 'inventory.stock_count',
    'opening_stock.read', 'opening_stock.create', 'opening_stock.confirm',
    'inventory.migrate_legacy.preview', 'inventory.migrate_legacy.execute',
    'retail_brands.read', 'retail_brands.manage',
    'quick_stock_receive.read', 'quick_stock_receive.create', 'quick_stock_receive.post',
    'retail_units.verify', 'retail_barcodes.print', 'inventory.view_cost',
    'grn.read', 'grn.create', 'grn.confirm', 'grn.cancel',
    'retail_units.read', 'retail_units.manage',
    'reports:view', 'reports.view',
    'voucher.read', 'voucher.issue_paid', 'voucher.issue_free', 'voucher.redeem', 'voucher.print', 'voucher.reprint', 'voucher.cancel', 'voucher.block', 'voucher.reissue', 'voucher.view_history', 'voucher.view_reports', 'voucher.manage_settings', 'voucher.audit_view', 'voucher.approve_reversal',
    'suppliers.read', 'suppliers.create', 'suppliers.update', 'suppliers.manage_status',
    'supplier_invoices.read', 'supplier_invoices.create', 'supplier_invoices.cancel',
    'supplier_payments.read', 'supplier_payments.create', 'supplier_payments.manage_cheque',
    'grn.read', 'grn.create', 'grn.confirm', 'grn.cancel',
    'expenses.read', 'expenses.create', 'expenses.categories.manage',
  ],
  CASHIER: [
    'employees.read',
    'customers.read', 'customers.lookup', 'customers.create', 'customers.update',
    'appointments.read', 'appointments.create', 'appointments.update', 'appointments.reschedule', 'appointments.manage_status', 'appointments.cancel', 'appointments.view_history',
    'payment_routing.read',
    'bank_accounts.read', 'card_terminals.read',
    'cash_drawer.read', 'cash_drawer.open', 'cash_drawer.close', 'cash_drawer.record_cash_in', 'cash_drawer.record_cash_out', 'cash_drawer.cash_drop', 'cash_drawer.view_history',
    'sections.read',
    'service_categories.read',
    'services.read', 'services:read',
    'pos:operate', 'pos.access', 'invoices.read', 'invoices.create', 'invoices.update_draft', 'invoices.issue', 'invoices.view_history', 'invoices.print', 'invoices.correct_completed_employee',
    'payments.read', 'payments.collect_cash', 'payments.initiate_card', 'payments.confirm_card', 'payments.view_receipts', 'payments.print_receipts', 'payments.view_history',
    'payments.initiate_bank_transfer', 'payments.read_bank_transfers', 'payments.view_bank_evidence',
    'products.read', 'product_categories.read', 'inventory.read', 'retail_units.read',
    'system:health', 'system.health',
    'voucher.read', 'voucher.issue_paid', 'voucher.redeem', 'voucher.print', 'voucher.reprint', 'voucher.view_history',
    'expenses.read', 'expenses.create', 'expenses.categories.manage',
  ],
  STOCK_KEEPER: [
    'sections.read',
    'products.read', 'products.create', 'products.update', 'products.manage_status', 'products.manage_prices',
    'product_categories.read', 'product_categories.manage',
    'inventory.read', 'inventory.view_movements', 'inventory.opening_stock', 'inventory.adjust', 'inventory.stock_count',
    'opening_stock.read', 'opening_stock.create', 'opening_stock.confirm',
    'inventory.migrate_legacy.preview', 'inventory.migrate_legacy.execute',
    'retail_brands.read', 'retail_brands.manage',
    'quick_stock_receive.read', 'quick_stock_receive.create', 'quick_stock_receive.post',
    'retail_units.verify', 'retail_barcodes.print', 'inventory.view_cost',
    'grn.read', 'grn.create', 'grn.confirm', 'grn.cancel',
    'retail_units.read', 'retail_units.manage',
    'suppliers.read', 'suppliers.create', 'supplier_invoices.read', 'supplier_invoices.create',
    'grn.read', 'grn.create', 'grn.confirm', 'grn.cancel',
    'system:health', 'system.health',
  ],
  HAIRDRESSER: [
    'customers.lookup',
    'appointments.read', 'appointments.manage_status',
    'sections.read',
    'service_categories.read',
    'services.read', 'services:read',
    'system:health', 'system.health',
  ],
};

async function main() {
  console.log('Seeding Permissions...');
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, description: perm.description, module: perm.module },
      create: perm,
    });
  }

  console.log('Seeding Roles...');
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: { name: role.name, description: role.description, isSystem: true },
    });
  }

  console.log('Seeding Canonical Sections...');
  for (const sec of CANONICAL_SECTIONS) {
    await prisma.section.upsert({
      where: { code: sec.code },
      update: { name: sec.name, description: sec.description, isSystem: sec.isSystem },
      create: { code: sec.code, name: sec.name, description: sec.description, isSystem: sec.isSystem, isActive: true },
    });
  }

  console.log('Seeding Initial Designations...');
  for (const desig of INITIAL_DESIGNATIONS) {
    await prisma.employeeDesignation.upsert({
      where: { name: desig.name },
      update: { description: desig.description, canPerformServices: desig.canPerformServices },
      create: { name: desig.name, description: desig.description, canPerformServices: desig.canPerformServices, isActive: true },
    });
  }

  console.log('Seeding Initial Bank Accounts, Card Terminals and Payment Routing...');
  const gentsSec = await prisma.section.findUnique({ where: { code: 'GENTS' } });
  const ladiesSec = await prisma.section.findUnique({ where: { code: 'LADIES' } });
  const weddingsSec = await prisma.section.findUnique({ where: { code: 'WEDDINGS' } });
  const retailSec = await prisma.section.findUnique({ where: { code: 'RETAIL' } });

  if (gentsSec && ladiesSec && weddingsSec && retailSec) {
    let commBank = await prisma.bankAccount.findFirst({ where: { accountAlias: 'Commercial Bank - Gents Main' } });
    if (!commBank) {
      commBank = await prisma.bankAccount.create({
        data: {
          accountAlias: 'Commercial Bank - Gents Main',
          bankName: 'Commercial Bank of Ceylon',
          accountHolderName: 'Hair Avenue Pvt Ltd',
          accountNumber: '1000889911',
          branch: 'Colombo 03',
          currency: 'LKR',
          isActive: true,
          notes: 'Operating account for Gents salon section',
        },
      });
    }

    let sampathBank = await prisma.bankAccount.findFirst({ where: { accountAlias: 'Sampath Bank - Ladies Main' } });
    if (!sampathBank) {
      sampathBank = await prisma.bankAccount.create({
        data: {
          accountAlias: 'Sampath Bank - Ladies Main',
          bankName: 'Sampath Bank PLC',
          accountHolderName: 'Hair Avenue Pvt Ltd',
          accountNumber: '2000776622',
          branch: 'Colombo 07',
          currency: 'LKR',
          isActive: true,
          notes: 'Operating account for Ladies salon section',
        },
      });
    }

    let hnbBank = await prisma.bankAccount.findFirst({ where: { accountAlias: 'HNB - Weddings Premium' } });
    if (!hnbBank) {
      hnbBank = await prisma.bankAccount.create({
        data: {
          accountAlias: 'HNB - Weddings Premium',
          bankName: 'Hatton National Bank',
          accountHolderName: 'Hair Avenue Pvt Ltd',
          accountNumber: '3000665533',
          branch: 'Kollupitiya',
          currency: 'LKR',
          isActive: true,
          notes: 'Operating account for Weddings & Bridal suite',
        },
      });
    }

    let termGents = await prisma.cardTerminal.findUnique({ where: { terminalCode: 'TERM-GENTS-01' } });
    if (!termGents) {
      termGents = await prisma.cardTerminal.create({
        data: {
          terminalCode: 'TERM-GENTS-01',
          terminalName: 'Gents POS Counter Terminal',
          provider: 'Commercial Bank',
          model: 'Verifone V200t',
          tid: 'TID-COMM-001',
          settlementBankAccountId: commBank.id,
          isActive: true,
          notes: 'Dedicated desktop card terminal at Gents counter',
        },
      });
    }

    let termLadies = await prisma.cardTerminal.findUnique({ where: { terminalCode: 'TERM-LADIES-01' } });
    if (!termLadies) {
      termLadies = await prisma.cardTerminal.create({
        data: {
          terminalCode: 'TERM-LADIES-01',
          terminalName: 'Ladies Reception Terminal',
          provider: 'Sampath Bank',
          model: 'PAX A920',
          tid: 'TID-SAMP-002',
          settlementBankAccountId: sampathBank.id,
          isActive: true,
          notes: 'Wireless smart terminal at Ladies reception',
        },
      });
    }

    let termWeddings = await prisma.cardTerminal.findUnique({ where: { terminalCode: 'TERM-WEDDINGS-01' } });
    if (!termWeddings) {
      termWeddings = await prisma.cardTerminal.create({
        data: {
          terminalCode: 'TERM-WEDDINGS-01',
          terminalName: 'Weddings Suite Wireless Terminal',
          provider: 'Hatton National Bank',
          model: 'Ingenico Move 3500',
          tid: 'TID-HNB-003',
          settlementBankAccountId: hnbBank.id,
          isActive: true,
          notes: 'Mobile terminal for Weddings & VIP suites',
        },
      });
    }

    await prisma.sectionBankAccountAssignment.upsert({
      where: { sectionId_bankAccountId: { sectionId: gentsSec.id, bankAccountId: commBank.id } },
      update: {},
      create: { sectionId: gentsSec.id, bankAccountId: commBank.id, isDefault: true, isActive: true },
    });

    await prisma.sectionBankAccountAssignment.upsert({
      where: { sectionId_bankAccountId: { sectionId: ladiesSec.id, bankAccountId: sampathBank.id } },
      update: {},
      create: { sectionId: ladiesSec.id, bankAccountId: sampathBank.id, isDefault: true, isActive: true },
    });

    await prisma.sectionBankAccountAssignment.upsert({
      where: { sectionId_bankAccountId: { sectionId: weddingsSec.id, bankAccountId: hnbBank.id } },
      update: {},
      create: { sectionId: weddingsSec.id, bankAccountId: hnbBank.id, isDefault: true, isActive: true },
    });

    await prisma.sectionCardTerminalAssignment.upsert({
      where: { sectionId_cardTerminalId: { sectionId: gentsSec.id, cardTerminalId: termGents.id } },
      update: {},
      create: { sectionId: gentsSec.id, cardTerminalId: termGents.id, isDefault: true, isActive: true },
    });

    await prisma.sectionCardTerminalAssignment.upsert({
      where: { sectionId_cardTerminalId: { sectionId: ladiesSec.id, cardTerminalId: termLadies.id } },
      update: {},
      create: { sectionId: ladiesSec.id, cardTerminalId: termLadies.id, isDefault: true, isActive: true },
    });

    await prisma.sectionCardTerminalAssignment.upsert({
      where: { sectionId_cardTerminalId: { sectionId: weddingsSec.id, cardTerminalId: termWeddings.id } },
      update: {},
      create: { sectionId: weddingsSec.id, cardTerminalId: termWeddings.id, isDefault: true, isActive: true },
    });

    const existingRetailSetting = await prisma.retailPaymentRoutingSetting.findFirst();
    if (!existingRetailSetting) {
      await prisma.retailPaymentRoutingSetting.create({
        data: {
          parentSectionId: ladiesSec.id,
          isActive: true,
        },
      });
      await prisma.retailPaymentRoutingHistory.create({
        data: {
          newParentSectionId: ladiesSec.id,
          reason: 'Initial system default payment routing for Retail section',
        },
      });
    }
  }

  console.log('Seeding default expense categories...');
  const DEFAULT_EXPENSE_CATEGORIES = [
    {
      code: 'PETTY_CASH',
      name: 'Petty Cash / Miscellaneous',
      description: 'Small cash payouts and miscellaneous operational costs',
    },
    {
      code: 'REFRESHMENTS',
      name: 'Staff Refreshments',
      description: 'Tea, snacks, and staff refreshments',
    },
    {
      code: 'SUPPLIES',
      name: 'Salon Supplies',
      description: 'Cleaning materials, consumables, and minor supplies',
    },
    {
      code: 'MAINTENANCE',
      name: 'Repairs & Maintenance',
      description: 'Equipment repair and facility maintenance',
    },
    {
      code: 'UTILITIES',
      name: 'Utilities',
      description: 'Electricity, water, internet, and utility bills',
    },
  ] as const;

  for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
    await prisma.expenseCategory.upsert({
      where: { code: cat.code },
      update: { name: cat.name, description: cat.description, isActive: true },
      create: { ...cat, isActive: true },
    });
  }

  console.log('Seeding Shared Physical Cash Drawer...');
  await prisma.cashDrawer.upsert({
    where: { code: 'MAIN' },
    update: {},
    create: {
      code: 'MAIN',
      name: 'Main Salon Cash Drawer',
      description: 'Single shared physical cash drawer counter for all salon sections (Gents, Ladies, Weddings, Retail)',
      isActive: true,
    },
  });

  console.log('Mapping Role Permissions...');
  for (const [roleName, permissionCodes] of Object.entries(ROLE_PERMISSIONS_MAP)) {
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    if (!role) continue;

    for (const code of permissionCodes) {
      const permission = await prisma.permission.findUnique({ where: { code } });
      if (!permission) continue;

      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: permission.id,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId: permission.id,
        },
      });
    }
  }

  console.log('Checking Initial Administrator Bootstrap...');
  const adminUsername = (process.env.BOOTSTRAP_ADMIN_USERNAME || 'admin').toLowerCase().trim();
  const adminEmail = (process.env.BOOTSTRAP_ADMIN_EMAIL || 'admin@hairavenue.local').toLowerCase().trim();
  const adminFullName = process.env.BOOTSTRAP_ADMIN_FULLNAME || 'System Administrator';

  const existingAdmin = await prisma.userAccount.findFirst({
    where: {
      OR: [{ username: adminUsername }, { email: adminEmail }],
    },
  });

  const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
  if (!adminRole) {
    throw new Error('ADMIN role could not be located in database.');
  }

  if (!existingAdmin) {
    let adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;

    if (!adminPassword) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error(
          'BOOTSTRAP_ADMIN_PASSWORD environment variable must be set in production to initialize the administrator account.',
        );
      }
      // Non-production fallback: generate a high-entropy random password
      adminPassword = crypto.randomBytes(12).toString('base64url') + 'Aa1!';
      console.log('======================================================================');
      console.log('[SECURITY] Generated initial temporary administrator credentials:');
      console.log(`[SECURITY] Username: ${adminUsername} | Temporary Password: ${adminPassword}`);
      console.log('[SECURITY] Password change is required on first login.');
      console.log('======================================================================');
    } else {
      // Validate provided password complexity
      if (
        adminPassword.length < 8 ||
        !/[A-Z]/.test(adminPassword) ||
        !/[a-z]/.test(adminPassword) ||
        !/[\d\W]/.test(adminPassword)
      ) {
        throw new Error(
          'BOOTSTRAP_ADMIN_PASSWORD does not meet complexity requirements (min 8 chars, 1 uppercase, 1 lowercase, 1 number/symbol).',
        );
      }
    }

    console.log(`Bootstrapping initial Administrator user: ${adminUsername} (${adminEmail})...`);
    const passwordHash = await argon2.hash(adminPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const user = await prisma.userAccount.create({
      data: {
        username: adminUsername,
        email: adminEmail,
        fullName: adminFullName,
        passwordHash,
        isActive: true,
        isPasswordChangeRequired: true,
      },
    });

    await prisma.userRole.create({
      data: {
        userId: user.id,
        roleId: adminRole.id,
        assignedBy: 'SYSTEM_BOOTSTRAP',
      },
    });

    await prisma.securityAuditEvent.create({
      data: {
        action: 'BOOTSTRAP_ADMIN_CREATED',
        status: 'SUCCESS',
        actorUsername: 'SYSTEM',
        targetId: user.id,
        targetType: 'USER',
        details: JSON.stringify({ username: user.username, email: user.email }),
      },
    });

    console.log('Initial Administrator created successfully with required first-login password change.');
  } else {
    console.log(
      `Administrator account exists (${existingAdmin.username}). Preserving existing credentials without modification.`,
    );
    // Ensure role assignment exists
    const hasRole = await prisma.userRole.findUnique({
      where: {
        userId_roleId: {
          userId: existingAdmin.id,
          roleId: adminRole.id,
        },
      },
    });

    if (!hasRole) {
      await prisma.userRole.create({
        data: {
          userId: existingAdmin.id,
          roleId: adminRole.id,
          assignedBy: 'SYSTEM_BOOTSTRAP',
        },
      });
      console.log('Assigned ADMIN role to existing administrator.');
    }
  }

  console.log('Seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed execution error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

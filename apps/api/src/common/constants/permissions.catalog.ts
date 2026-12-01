export interface PermissionDefinition {
  code: string;
  name: string;
  description: string;
  module: string;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  // User Management
  {
    code: 'users.read',
    name: 'View Users',
    description: 'View user accounts, staff details, and account statuses',
    module: 'Users & Access',
  },
  {
    code: 'users.create',
    name: 'Create Users',
    description: 'Provision new staff logins and initial role assignments',
    module: 'Users & Access',
  },
  {
    code: 'users.update',
    name: 'Update Users',
    description: 'Update user profiles and toggle active/inactive status',
    module: 'Users & Access',
  },
  {
    code: 'users.manage_roles',
    name: 'Manage User Roles',
    description: 'Assign or revoke operational roles for user accounts',
    module: 'Users & Access',
  },
  {
    code: 'users.reset_password',
    name: 'Reset User Password',
    description: 'Perform administrative password resets for staff accounts',
    module: 'Users & Access',
  },

  // Role Management
  {
    code: 'roles.read',
    name: 'View Roles',
    description: 'Inspect operational roles, permissions, and assigned staff',
    module: 'Role Management',
  },
  {
    code: 'roles.create',
    name: 'Create Roles',
    description: 'Create custom operational roles with permission sets',
    module: 'Role Management',
  },
  {
    code: 'roles.update',
    name: 'Update Roles',
    description: 'Edit custom role names, descriptions, and active status',
    module: 'Role Management',
  },
  {
    code: 'roles.manage_permissions',
    name: 'Manage Role Permissions',
    description: 'Assign or revoke permissions for custom roles',
    module: 'Role Management',
  },

  // Security Audit
  {
    code: 'audit.read',
    name: 'View Audit Events',
    description: 'View immutable security audit trail and access logs',
    module: 'Security & Audit',
  },

  // System Probes
  {
    code: 'system.health',
    name: 'View System Health',
    description: 'Inspect API uptime, latency, and database health probes',
    module: 'System',
  },

  // Employee Management
  {
    code: 'employees.read',
    name: 'View Employees',
    description: 'View central employee master, profiles, and designations',
    module: 'Employees',
  },
  {
    code: 'employees.create',
    name: 'Create Employees',
    description: 'Register new employee records in the central employee master',
    module: 'Employees',
  },
  {
    code: 'employees.update',
    name: 'Update Employees',
    description: 'Modify employee personal details, contacts, and section assignments',
    module: 'Employees',
  },
  {
    code: 'employees.manage_status',
    name: 'Manage Employment Status',
    description: 'Activate or deactivate employee employment status',
    module: 'Employees',
  },
  {
    code: 'employees.manage_designations',
    name: 'Manage Designations',
    description: 'Create and configure job designations and responsibilities',
    module: 'Employees',
  },
  {
    code: 'employees.view_history',
    name: 'View Employee History',
    description: 'Inspect employee designation changes and employment history',
    module: 'Employees',
  },
  // Customer Management
  {
    code: 'customers.read',
    name: 'View Customers',
    description: 'View customer records, profiles, and contact details',
    module: 'Customers',
  },
  {
    code: 'customers.lookup',
    name: 'Lookup Customers',
    description: 'Fast phone and name search for checkout and appointments',
    module: 'Customers',
  },
  {
    code: 'customers.create',
    name: 'Create Customers',
    description: 'Register new customer records in the central customer master',
    module: 'Customers',
  },
  {
    code: 'customers.update',
    name: 'Update Customers',
    description: 'Edit customer personal details, contact numbers, and preferences',
    module: 'Customers',
  },
  {
    code: 'customers.manage_status',
    name: 'Manage Customer Status',
    description: 'Activate or deactivate customer records',
    module: 'Customers',
  },
  {
    code: 'customers.view_history',
    name: 'View Customer History',
    description: 'View customer profile change history and audit trail',
    module: 'Customers',
  },
  // Appointment Management
  {
    code: 'appointments.read',
    name: 'View Appointments',
    description: 'View appointment calendar, daily/weekly schedules, and details',
    module: 'Appointments',
  },
  {
    code: 'appointments.create',
    name: 'Create Appointments',
    description: 'Schedule new client service appointments and assign performing stylists',
    module: 'Appointments',
  },
  {
    code: 'appointments.update',
    name: 'Update Appointments',
    description: 'Modify appointment details, notes, and service lines',
    module: 'Appointments',
  },
  {
    code: 'appointments.reschedule',
    name: 'Reschedule Appointments',
    description: 'Reschedule appointment dates, start times, and durations',
    module: 'Appointments',
  },
  {
    code: 'appointments.manage_status',
    name: 'Manage Appointment Status',
    description: 'Advance appointment lifecycle (check-in, in-service, complete)',
    module: 'Appointments',
  },
  {
    code: 'appointments.cancel',
    name: 'Cancel Appointments',
    description: 'Cancel client appointments with documented justification',
    module: 'Appointments',
  },
  {
    code: 'appointments.view_history',
    name: 'View Appointment History',
    description: 'Inspect appointment change logs, rescheduling records, and audit events',
    module: 'Appointments',
  },
  // Sections & Services Catalog
  {
    code: 'sections.read',
    name: 'View Sections',
    description: 'View business sections and operational configurations',
    module: 'Sections & Services',
  },
  {
    code: 'sections.manage',
    name: 'Manage Sections',
    description: 'Update business section details, status and descriptions',
    module: 'Sections & Services',
  },
  {
    code: 'service_categories.read',
    name: 'View Service Categories',
    description: 'View service categories within salon sections',
    module: 'Sections & Services',
  },
  {
    code: 'service_categories.create',
    name: 'Create Service Categories',
    description: 'Add new service category groups under business sections',
    module: 'Sections & Services',
  },
  {
    code: 'service_categories.update',
    name: 'Update Service Categories',
    description: 'Modify service category names and descriptions',
    module: 'Sections & Services',
  },
  {
    code: 'service_categories.manage_status',
    name: 'Manage Category Status',
    description: 'Activate or deactivate service categories',
    module: 'Sections & Services',
  },
  {
    code: 'services.read',
    name: 'View Services',
    description: 'View salon service catalog, section assignments and pricing',
    module: 'Sections & Services',
  },
  {
    code: 'services.create',
    name: 'Create Services',
    description: 'Register new salon services under section categories',
    module: 'Sections & Services',
  },
  {
    code: 'services.update',
    name: 'Update Services',
    description: 'Modify salon service details, descriptions and durations',
    module: 'Sections & Services',
  },
  {
    code: 'services.manage_status',
    name: 'Manage Service Status',
    description: 'Activate or deactivate salon services from catalog',
    module: 'Sections & Services',
  },
  {
    code: 'services.manage_prices',
    name: 'Manage Service Pricing',
    description: 'Adjust service base pricing and maintain price audit trail',
    module: 'Sections & Services',
  },
  // POS Cart & Invoicing
  {
    code: 'pos.access',
    name: 'Access POS',
    description: 'Access cashier checkout and billing cart workspace',
    module: 'POS & Billing',
  },
  {
    code: 'invoices.read',
    name: 'View Invoices',
    description: 'View invoice directory, details, and customer billing history',
    module: 'POS & Billing',
  },
  {
    code: 'invoices.create',
    name: 'Create Invoices',
    description: 'Create POS service cart and draft invoices',
    module: 'POS & Billing',
  },
  {
    code: 'invoices.update_draft',
    name: 'Update Draft Invoices',
    description: 'Modify lines, customer selection, and performers on draft invoices',
    module: 'POS & Billing',
  },
  {
    code: 'invoices.issue',
    name: 'Issue Invoices',
    description: 'Finalize and issue draft invoices with sequential invoice numbers',
    module: 'POS & Billing',
  },
  {
    code: 'invoices.void',
    name: 'Void Invoices',
    description: 'Void issued invoices with documented justification reason',
    module: 'POS & Billing',
  },
  {
    code: 'invoices.view_history',
    name: 'View Invoice History',
    description: 'Inspect invoice lifecycle transitions and audit logs',
    module: 'POS & Billing',
  },
  {
    code: 'invoices.print',
    name: 'Print Invoices',
    description: 'Generate official printable customer invoices',
    module: 'POS & Billing',
  },
  {
    code: 'invoices.correct_completed_employee',
    name: 'Correct Completed Sale Employee',
    description:
      'Change assigned performer on an issued invoice service line without altering financial settlement',
    module: 'POS & Billing',
  },
  // Payments & Settlement
  {
    code: 'payments.read',
    name: 'View Payments',
    description: 'View invoice payment transactions, receipts, and settlement history',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.collect_cash',
    name: 'Collect Cash Payments',
    description: 'Process cash payments against issued invoices linked to the active cash drawer',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.initiate_card',
    name: 'Initiate Card Payments',
    description: 'Initiate card payment settlements routed to section-assigned card terminals',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.confirm_card',
    name: 'Confirm Card Payments',
    description: 'Attest physical card terminal transaction approval reference and finalize card settlement',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.view_receipts',
    name: 'View Payment Receipts',
    description: 'Inspect official payment receipts and payment audit snapshots',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.print_receipts',
    name: 'Print Payment Receipts',
    description: 'Generate and print official salon payment receipt slips',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.view_history',
    name: 'View Payment History',
    description: 'View payment transaction audit trails and settlement history',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.initiate_bank_transfer',
    name: 'Initiate Bank Transfers',
    description: 'Record pending bank transfer payments routed to section bank accounts',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.read_bank_transfers',
    name: 'View Bank Transfers',
    description: 'View pending, approved, and rejected bank transfer verification queues',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.review_bank_transfers',
    name: 'Review Bank Transfers',
    description: 'Inspect customer bank transfer details, references, and supporting evidence',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.approve_bank_transfer',
    name: 'Approve Bank Transfers',
    description: 'Perform independent bank verification and approve bank transfers with private PIN',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.reject_bank_transfer',
    name: 'Reject Bank Transfers',
    description: 'Reject invalid or unverified bank transfers with mandatory reason and private PIN',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.view_bank_evidence',
    name: 'View Bank Transfer Evidence',
    description: 'Securely view or download supporting bank transfer deposit slips or receipt attachments',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.manage_own_approval_pin',
    name: 'Manage Own Approval PIN',
    description: 'Enroll and change personal private manager approval PIN',
    module: 'Payments & Settlement',
  },
  {
    code: 'payments.manage_pin_reset',
    name: 'Reset Manager Approval PINs',
    description: 'Administrative reset of another manager\'s approval PIN requiring re-enrollment',
    module: 'Payments & Settlement',
  },
  // Banking & Payment Routing
  {
    code: 'bank_accounts.read',
    name: 'View Bank Accounts',
    description: 'View salon business bank accounts and details',
    module: 'Banking & Payment Routing',
  },
  {
    code: 'bank_accounts.create',
    name: 'Create Bank Accounts',
    description: 'Register new salon business bank accounts',
    module: 'Banking & Payment Routing',
  },
  {
    code: 'bank_accounts.update',
    name: 'Update Bank Accounts',
    description: 'Modify bank account details and configuration',
    module: 'Banking & Payment Routing',
  },
  {
    code: 'bank_accounts.manage_status',
    name: 'Manage Bank Account Status',
    description: 'Activate or deactivate salon bank accounts',
    module: 'Banking & Payment Routing',
  },
  {
    code: 'card_terminals.read',
    name: 'View Card Terminals',
    description: 'View POS card machine terminals and configurations',
    module: 'Banking & Payment Routing',
  },
  {
    code: 'card_terminals.create',
    name: 'Create Card Terminals',
    description: 'Register physical card terminals and acquirer IDs',
    module: 'Banking & Payment Routing',
  },
  {
    code: 'card_terminals.update',
    name: 'Update Card Terminals',
    description: 'Modify card terminal settings and settlement accounts',
    module: 'Banking & Payment Routing',
  },
  {
    code: 'card_terminals.manage_status',
    name: 'Manage Card Terminal Status',
    description: 'Activate or deactivate card terminals',
    module: 'Banking & Payment Routing',
  },
  {
    code: 'payment_routing.read',
    name: 'View Payment Routing',
    description: 'Inspect section payment routing and Retail parent settings',
    module: 'Banking & Payment Routing',
  },
  {
    code: 'payment_routing.update',
    name: 'Manage Payment Routing',
    description: 'Configure section bank/terminal mappings and Retail parent routing',
    module: 'Banking & Payment Routing',
  },

  // Cash Drawer & Cashier Sessions
  {
    code: 'cash_drawer.read',
    name: 'View Cash Drawer',
    description: 'Inspect cash drawer session status, balance, and ledger',
    module: 'Cash Drawer',
  },
  {
    code: 'cash_drawer.open',
    name: 'Open Cash Drawer',
    description: 'Open a new daily cash drawer session with manual opening cash',
    module: 'Cash Drawer',
  },
  {
    code: 'cash_drawer.close',
    name: 'Close Cash Drawer',
    description: 'Perform standard closing and reconciliation of an active drawer session',
    module: 'Cash Drawer',
  },
  {
    code: 'cash_drawer.record_cash_in',
    name: 'Record Cash In',
    description: 'Record manual authorized physical cash additions to the drawer',
    module: 'Cash Drawer',
  },
  {
    code: 'cash_drawer.record_cash_out',
    name: 'Record Cash Out',
    description: 'Record manual authorized physical cash removals from the drawer',
    module: 'Cash Drawer',
  },
  {
    code: 'cash_drawer.cash_drop',
    name: 'Record Cash Drop',
    description: 'Transfer cash from drawer to safe or secure holding location',
    module: 'Cash Drawer',
  },
  {
    code: 'cash_drawer.view_history',
    name: 'View Cash Drawer History',
    description: 'View past cash drawer sessions and movement ledgers',
    module: 'Cash Drawer',
  },
  {
    code: 'cash_drawer.view_reconciliation',
    name: 'View Cash Reconciliation',
    description: 'View detailed closing cash reconciliation and discrepancy reports',
    module: 'Cash Drawer',
  },
  {
    code: 'cash_drawer.manager_override',
    name: 'Manager Cash Drawer Override',
    description: 'Emergency close another cashier\'s drawer session with audited justification',
    module: 'Cash Drawer',
  },

  // Retail Inventory & Product Management
  {
    code: 'products.read',
    name: 'View Products',
    description: 'View retail products, SKUs, barcodes, and pricing details',
    module: 'Retail Inventory',
  },
  {
    code: 'products.create',
    name: 'Create Products',
    description: 'Register new retail products and SKUs in the catalog',
    module: 'Retail Inventory',
  },
  {
    code: 'products.update',
    name: 'Update Products',
    description: 'Modify retail product details, brand, barcode, and specifications',
    module: 'Retail Inventory',
  },
  {
    code: 'products.manage_status',
    name: 'Manage Product Status',
    description: 'Activate or deactivate retail products in the catalog',
    module: 'Retail Inventory',
  },
  {
    code: 'products.manage_prices',
    name: 'Manage Product Prices',
    description: 'Authorize and audit retail selling price adjustments',
    module: 'Retail Inventory',
  },
  {
    code: 'product_categories.read',
    name: 'View Product Categories',
    description: 'View retail product categories and classification hierarchy',
    module: 'Retail Inventory',
  },
  {
    code: 'product_categories.manage',
    name: 'Manage Product Categories',
    description: 'Create, edit, and toggle status of retail product categories',
    module: 'Retail Inventory',
  },
  {
    code: 'inventory.read',
    name: 'View Inventory',
    description: 'View retail SKU stock quantities, balances, and low-stock indicators',
    module: 'Retail Inventory',
  },
  {
    code: 'inventory.view_movements',
    name: 'View Inventory Movements',
    description: 'Inspect immutable stock ledger and movement history',
    module: 'Retail Inventory',
  },
  {
    code: 'inventory.opening_stock',
    name: 'Register Opening Stock',
    description: 'Perform authorized one-time initial stock registration for products',
    module: 'Retail Inventory',
  },
  {
    code: 'inventory.adjust',
    name: 'Adjust Stock',
    description: 'Record authorized manual stock increases and decreases with justification',
    module: 'Retail Inventory',
  },
  {
    code: 'inventory.stock_count',
    name: 'Reconcile Stock Count',
    description: 'Perform physical stock counts and post audited variance reconciliation',
    module: 'Retail Inventory',
  },
  {
    code: 'retail_units.read',
    name: 'View Serialized Units',
    description: 'Lookup retail unit barcodes and view unit stock metrics',
    module: 'Retail Inventory',
  },
  {
    code: 'retail_units.manage',
    name: 'Manage Serialized Units',
    description: 'Mint units in pilot mode and transition unit lifecycle with audit',
    module: 'Retail Inventory',
  },
  {
    code: 'opening_stock.read',
    name: 'View Opening Stock Entries',
    description: 'View serialized opening stock drafts and confirmed postings',
    module: 'Retail Inventory',
  },
  {
    code: 'opening_stock.create',
    name: 'Create Opening Stock Entries',
    description: 'Create draft opening stock entries for new RETAIL SKUs',
    module: 'Retail Inventory',
  },
  {
    code: 'opening_stock.confirm',
    name: 'Confirm Opening Stock Entries',
    description: 'Post opening stock and mint serialized units atomically',
    module: 'Retail Inventory',
  },
  {
    code: 'inventory.migrate_legacy.preview',
    name: 'Legacy Migration Preview',
    description: 'Review eligibility and create legacy stock migration preview batches',
    module: 'Retail Inventory',
  },
  {
    code: 'inventory.migrate_legacy.execute',
    name: 'Legacy Migration Execute',
    description: 'Authorize conversion of legacy quantity stock into serialized units',
    module: 'Retail Inventory',
  },
  {
    code: 'retail_brands.read',
    name: 'View Retail Brands',
    description: 'View brand master and codes for structured barcodes',
    module: 'Retail Inventory',
  },
  {
    code: 'retail_brands.manage',
    name: 'Manage Retail Brands',
    description: 'Create and update retail brands',
    module: 'Retail Inventory',
  },
  {
    code: 'quick_stock_receive.read',
    name: 'View Quick Stock Receive',
    description: 'View quick receive drafts and postings',
    module: 'Retail Inventory',
  },
  {
    code: 'quick_stock_receive.create',
    name: 'Create Quick Stock Receive',
    description: 'Create quick receive drafts after opening stock',
    module: 'Retail Inventory',
  },
  {
    code: 'quick_stock_receive.post',
    name: 'Post Quick Stock Receive',
    description: 'Post quick receive and mint units',
    module: 'Retail Inventory',
  },
  {
    code: 'retail_units.verify',
    name: 'Verify Unit Barcodes',
    description: 'Scan and verify physical unit labels',
    module: 'Retail Inventory',
  },
  {
    code: 'retail_barcodes.print',
    name: 'Print Unit Barcodes',
    description: 'Print and reprint Code 128 unit labels',
    module: 'Retail Inventory',
  },
  {
    code: 'inventory.view_cost',
    name: 'View Inventory Cost',
    description: 'View unit purchase cost snapshots',
    module: 'Retail Inventory',
  },
  {
    code: 'reports.view',
    name: 'View Reports',
    description: 'Access financial statements, revenue reports, and P&L analytics',
    module: 'Reports',
  },

  // Voucher Management
  {
    code: 'voucher.read',
    name: 'View Vouchers',
    description: 'View vouchers, details, status, and history',
    module: 'Vouchers',
  },
  {
    code: 'voucher.issue_paid',
    name: 'Issue Paid Voucher',
    description: 'Sell paid vouchers with cash, card, or bank transfer settlement',
    module: 'Vouchers',
  },
  {
    code: 'voucher.issue_free',
    name: 'Issue Free Voucher',
    description: 'Authorize complimentary salon gift and promotional vouchers',
    module: 'Vouchers',
  },
  {
    code: 'voucher.redeem',
    name: 'Redeem Voucher',
    description: 'Validate and redeem paid or complimentary vouchers at POS',
    module: 'Vouchers',
  },
  {
    code: 'voucher.print',
    name: 'Print Voucher',
    description: 'Print customer voucher slips',
    module: 'Vouchers',
  },
  {
    code: 'voucher.reprint',
    name: 'Reprint Voucher',
    description: 'Reprint previously issued voucher slips with audit logging',
    module: 'Vouchers',
  },
  {
    code: 'voucher.cancel',
    name: 'Cancel Voucher',
    description: 'Cancel unredeemed vouchers with documented justification',
    module: 'Vouchers',
  },
  {
    code: 'voucher.block',
    name: 'Block / Unblock Voucher',
    description: 'Temporarily block or unblock active vouchers from POS redemption',
    module: 'Vouchers',
  },
  {
    code: 'voucher.reissue',
    name: 'Reissue Voucher',
    description: 'Void and reissue replacement vouchers with allocated sequence number',
    module: 'Vouchers',
  },
  {
    code: 'voucher.view_history',
    name: 'View Voucher History',
    description: 'Inspect voucher lifecycle transitions and audit trail',
    module: 'Vouchers',
  },
  {
    code: 'voucher.view_reports',
    name: 'View Voucher Reports',
    description: 'Access voucher sales, liabilities, redemptions, and performance metrics',
    module: 'Vouchers',
  },
  {
    code: 'voucher.manage_settings',
    name: 'Manage Voucher Settings',
    description: 'Configure voucher policies, presets, minimum invoice rules, and validity',
    module: 'Vouchers',
  },
  {
    code: 'voucher.audit_view',
    name: 'View Voucher Audit',
    description: 'Inspect security audit events and failed lookup attempts for vouchers',
    module: 'Vouchers',
  },
  {
    code: 'voucher.approve_reversal',
    name: 'Approve Redemption Reversal',
    description: 'Authorize reversal of redeemed vouchers during invoice void/refund',
    module: 'Vouchers',
  },

  // Supplier Management & Accounts Payable
  {
    code: 'suppliers.read',
    name: 'View Suppliers',
    description: 'View supplier master directory, contact info, and profile details',
    module: 'Supplier Management',
  },
  {
    code: 'suppliers.create',
    name: 'Create Supplier',
    description: 'Register new suppliers with contact and credit terms',
    module: 'Supplier Management',
  },
  {
    code: 'suppliers.update',
    name: 'Update Supplier',
    description: 'Update supplier contact details, bank details, and credit terms',
    module: 'Supplier Management',
  },
  {
    code: 'suppliers.manage_status',
    name: 'Manage Supplier Status',
    description: 'Activate or deactivate supplier accounts',
    module: 'Supplier Management',
  },
  {
    code: 'suppliers.delete',
    name: 'Delete Supplier',
    description: 'Safely delete suppliers without linked financial history',
    module: 'Supplier Management',
  },
  {
    code: 'supplier_invoices.read',
    name: 'View Supplier Invoices',
    description: 'View supplier bills, outstanding liabilities, and aging reports',
    module: 'Supplier Management',
  },
  {
    code: 'supplier_invoices.create',
    name: 'Record Supplier Invoice',
    description: 'Record supplier bills and liability balances',
    module: 'Supplier Management',
  },
  {
    code: 'supplier_invoices.cancel',
    name: 'Cancel Supplier Invoice',
    description: 'Cancel unpaid supplier invoices with justification',
    module: 'Supplier Management',
  },
  {
    code: 'supplier_payments.read',
    name: 'View Supplier Payments',
    description: 'View supplier payment vouchers and settlement history',
    module: 'Supplier Management',
  },
  {
    code: 'supplier_payments.create',
    name: 'Record Supplier Payment',
    description: 'Disburse cash/bank settlements and allocate to open invoices',
    module: 'Supplier Management',
  },
  {
    code: 'supplier_payments.manage_cheque',
    name: 'Manage Cheque Lifecycle',
    description: 'Clear or mark supplier cheques as bounced',
    module: 'Supplier Management',
  },

  // Goods Received Notes (GRN) & Receiving
  {
    code: 'grn.read',
    name: 'View Goods Received Notes',
    description: 'View GRNs, received line items, and serialized unit barcodes',
    module: 'Purchasing & GRN',
  },
  {
    code: 'grn.create',
    name: 'Create Goods Received Notes',
    description: 'Draft and edit goods received notes with multi-product lines',
    module: 'Purchasing & GRN',
  },
  {
    code: 'grn.confirm',
    name: 'Confirm Goods Received Notes',
    description: 'Post GRNs, update inventory balances, and mint retail unit barcodes',
    module: 'Purchasing & GRN',
  },
  {
    code: 'grn.cancel',
    name: 'Cancel Goods Received Notes',
    description: 'Cancel draft goods received notes',
    module: 'Purchasing & GRN',
  },

  // Operational Expenses & Payouts
  {
    code: 'expenses.read',
    name: 'View Expenses',
    description: 'View recorded salon operational expenses, breakdowns, and summaries',
    module: 'Expenses',
  },
  {
    code: 'expenses.create',
    name: 'Record Expense',
    description: 'Record salon operational expenses and cash drawer payouts',
    module: 'Expenses',
  },
  {
    code: 'expenses.categories.manage',
    name: 'Manage Expense Categories',
    description: 'Create, update, and manage operational expense categories',
    module: 'Expenses',
  },
];


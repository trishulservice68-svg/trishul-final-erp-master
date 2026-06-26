-- ============================================================
-- TRISHUL SECURITY ERP - COMPLETE DATABASE SCHEMA
-- Supabase PostgreSQL
-- ============================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE company_type AS ENUM ('gst', 'non_gst');
CREATE TYPE entity_status AS ENUM ('active', 'inactive');
CREATE TYPE billing_cycle AS ENUM ('monthly', 'bimonthly', 'quarterly');
CREATE TYPE shift_type AS ENUM ('day', 'night', 'rotating');
CREATE TYPE attendance_status AS ENUM ('present', 'absent', 'half_day', 'weekly_off', 'holiday', 'overtime');
CREATE TYPE invoice_status AS ENUM ('draft', 'generated', 'sent', 'paid', 'partially_paid', 'overdue');
CREATE TYPE payment_mode AS ENUM ('cash', 'cheque', 'neft', 'rtgs', 'upi', 'imps');
CREATE TYPE recovery_method AS ENUM ('lump_sum', 'installment');
CREATE TYPE uniform_item AS ENUM ('shirt', 'pant', 'shoes', 'belt', 'cap', 'id_card');
CREATE TYPE expense_category AS ENUM ('fuel', 'office', 'uniform_purchase', 'recruitment', 'miscellaneous');
CREATE TYPE user_role AS ENUM ('super_admin', 'owner', 'hr_executive', 'accounts_executive', 'operations_manager', 'site_supervisor', 'client_portal', 'guard_portal');
CREATE TYPE doc_type AS ENUM ('aadhaar', 'pan', 'photograph', 'police_verification', 'bank_passbook', 'other');

-- ============================================================
-- MODULE 1: COMPANY MANAGEMENT
-- ============================================================

CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    company_type company_type NOT NULL DEFAULT 'non_gst',
    gst_number VARCHAR(15),
    pan_number VARCHAR(10),
    -- Bank Details
    bank_name VARCHAR(255),
    account_number VARCHAR(30),
    ifsc_code VARCHAR(11),
    branch_name VARCHAR(255),
    -- Contact
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(6),
    phone VARCHAR(15),
    email VARCHAR(255),
    -- Meta
    status entity_status NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- ============================================================
-- MODULE 2: CLIENT MANAGEMENT
-- ============================================================

CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_code VARCHAR(20) UNIQUE,
    name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(255),
    mobile VARCHAR(15),
    email VARCHAR(255),
    -- Billing Address
    billing_address TEXT,
    billing_city VARCHAR(100),
    billing_state VARCHAR(100),
    billing_pincode VARCHAR(6),
    gst_number VARCHAR(15),
    -- Assignment
    company_id UUID NOT NULL REFERENCES companies(id),
    -- Contract
    contract_start_date DATE,
    contract_end_date DATE,
    billing_cycle billing_cycle NOT NULL DEFAULT 'monthly',
    payment_terms_days INTEGER DEFAULT 30,
    -- Meta
    status entity_status NOT NULL DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- ============================================================
-- MODULE 3: SITE MANAGEMENT
-- ============================================================

CREATE TABLE sites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    site_code VARCHAR(20) UNIQUE,
    name VARCHAR(255) NOT NULL,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(6),
    -- Relations
    client_id UUID NOT NULL REFERENCES clients(id),
    -- Operational
    guards_required INTEGER NOT NULL DEFAULT 1,
    shift_structure shift_type NOT NULL DEFAULT 'day',
    -- Meta
    status entity_status NOT NULL DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- ============================================================
-- MODULE 4: GUARD MANAGEMENT
-- ============================================================

CREATE TABLE guards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_code VARCHAR(20) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    mobile VARCHAR(15) NOT NULL,
    aadhaar_number VARCHAR(12),
    pan_number VARCHAR(10),
    date_of_birth DATE,
    joining_date DATE NOT NULL,
    -- Salary
    basic_salary NUMERIC(10,2) NOT NULL DEFAULT 0,
    hra NUMERIC(10,2) DEFAULT 0,
    allowance NUMERIC(10,2) DEFAULT 0,
    -- Bank Details
    bank_name VARCHAR(255),
    account_number VARCHAR(30),
    ifsc_code VARCHAR(11),
    account_holder_name VARCHAR(255),
    -- Statutory
    uan_number VARCHAR(20),
    esic_number VARCHAR(20),
    -- Address
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(6),
    -- Emergency
    emergency_contact_name VARCHAR(255),
    emergency_contact_mobile VARCHAR(15),
    emergency_contact_relation VARCHAR(100),
    -- Meta
    status entity_status NOT NULL DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE TABLE guard_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guard_id UUID NOT NULL REFERENCES guards(id) ON DELETE CASCADE,
    doc_type doc_type NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER,
    mime_type VARCHAR(100),
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- ============================================================
-- MODULE 5: GUARD DEPLOYMENT
-- ============================================================

CREATE TABLE deployments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guard_id UUID NOT NULL REFERENCES guards(id),
    site_id UUID NOT NULL REFERENCES sites(id),
    shift shift_type NOT NULL DEFAULT 'day',
    start_date DATE NOT NULL,
    end_date DATE,
    replacement_guard_id UUID REFERENCES guards(id),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- ============================================================
-- MODULE 6: ATTENDANCE MANAGEMENT
-- ============================================================

CREATE TABLE attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guard_id UUID NOT NULL REFERENCES guards(id),
    site_id UUID NOT NULL REFERENCES sites(id),
    date DATE NOT NULL,
    shift shift_type NOT NULL DEFAULT 'day',
    status attendance_status NOT NULL DEFAULT 'present',
    ot_hours NUMERIC(4,2) DEFAULT 0,
    remarks TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (guard_id, date, shift)
);

-- ============================================================
-- MODULE 7: ADVANCE / KHARCHI MANAGEMENT
-- ============================================================

CREATE TABLE advances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guard_id UUID NOT NULL REFERENCES guards(id),
    date DATE NOT NULL,
    amount NUMERIC(10,2) NOT NULL,
    reason TEXT,
    recovery_method recovery_method NOT NULL DEFAULT 'installment',
    recovery_installments INTEGER DEFAULT 1,
    recovery_per_month NUMERIC(10,2),
    total_recovered NUMERIC(10,2) NOT NULL DEFAULT 0,
    balance_outstanding NUMERIC(10,2) GENERATED ALWAYS AS (amount - total_recovered) STORED,
    is_fully_recovered BOOLEAN NOT NULL DEFAULT FALSE,
    approved_by UUID REFERENCES auth.users(id),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE TABLE advance_recoveries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    advance_id UUID NOT NULL REFERENCES advances(id),
    payroll_month DATE NOT NULL,
    amount_recovered NUMERIC(10,2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- MODULE 8: UNIFORM MANAGEMENT
-- ============================================================

CREATE TABLE uniform_issuances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guard_id UUID NOT NULL REFERENCES guards(id),
    item uniform_item NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    cost_per_unit NUMERIC(10,2) NOT NULL,
    total_cost NUMERIC(10,2) GENERATED ALWAYS AS (quantity * cost_per_unit) STORED,
    issue_date DATE NOT NULL,
    deduction_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    deduction_months INTEGER DEFAULT 1,
    total_deducted NUMERIC(10,2) NOT NULL DEFAULT 0,
    balance_deduction NUMERIC(10,2) GENERATED ALWAYS AS (deduction_amount - total_deducted) STORED,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- ============================================================
-- MODULE 9: PAYROLL MANAGEMENT
-- ============================================================

CREATE TABLE payroll_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payroll_month DATE NOT NULL,
    company_id UUID NOT NULL REFERENCES companies(id),
    total_guards INTEGER,
    total_gross NUMERIC(12,2),
    total_deductions NUMERIC(12,2),
    total_net NUMERIC(12,2),
    status VARCHAR(50) NOT NULL DEFAULT 'draft',
    generated_at TIMESTAMPTZ,
    generated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (payroll_month, company_id)
);

CREATE TABLE payroll_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payroll_run_id UUID NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
    guard_id UUID NOT NULL REFERENCES guards(id),
    payroll_month DATE NOT NULL,
    -- Attendance Summary
    days_present NUMERIC(4,1) DEFAULT 0,
    days_absent NUMERIC(4,1) DEFAULT 0,
    days_half NUMERIC(4,1) DEFAULT 0,
    ot_hours NUMERIC(6,2) DEFAULT 0,
    -- Earnings
    basic_salary NUMERIC(10,2) DEFAULT 0,
    hra NUMERIC(10,2) DEFAULT 0,
    allowance NUMERIC(10,2) DEFAULT 0,
    ot_amount NUMERIC(10,2) DEFAULT 0,
    gross_salary NUMERIC(10,2) DEFAULT 0,
    -- Deductions
    advance_deduction NUMERIC(10,2) DEFAULT 0,
    uniform_deduction NUMERIC(10,2) DEFAULT 0,
    pf_deduction NUMERIC(10,2) DEFAULT 0,
    esic_deduction NUMERIC(10,2) DEFAULT 0,
    other_deduction NUMERIC(10,2) DEFAULT 0,
    total_deductions NUMERIC(10,2) DEFAULT 0,
    -- Net
    net_salary NUMERIC(10,2) DEFAULT 0,
    -- Payment
    is_paid BOOLEAN DEFAULT FALSE,
    payment_date DATE,
    payment_reference VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (payroll_run_id, guard_id)
);

-- ============================================================
-- MODULE 10: INVOICE MANAGEMENT
-- ============================================================

CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    client_id UUID NOT NULL REFERENCES clients(id),
    company_id UUID NOT NULL REFERENCES companies(id),
    billing_month DATE NOT NULL,
    -- Guard Details
    num_guards INTEGER NOT NULL DEFAULT 0,
    rate_per_guard NUMERIC(10,2) NOT NULL DEFAULT 0,
    guard_charges NUMERIC(12,2) GENERATED ALWAYS AS (num_guards * rate_per_guard) STORED,
    -- Additional
    ot_charges NUMERIC(10,2) DEFAULT 0,
    additional_charges NUMERIC(10,2) DEFAULT 0,
    additional_charges_description TEXT,
    -- Tax
    subtotal NUMERIC(12,2),
    gst_applicable BOOLEAN DEFAULT FALSE,
    gst_rate NUMERIC(5,2) DEFAULT 18.00,
    gst_amount NUMERIC(10,2) DEFAULT 0,
    total_amount NUMERIC(12,2),
    -- Status
    status invoice_status NOT NULL DEFAULT 'draft',
    issued_date DATE,
    due_date DATE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- ============================================================
-- MODULE 11: COLLECTION MANAGEMENT
-- ============================================================

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id),
    payment_date DATE NOT NULL,
    amount NUMERIC(12,2) NOT NULL,
    payment_mode payment_mode NOT NULL,
    reference_number VARCHAR(255),
    bank_name VARCHAR(255),
    remarks TEXT,
    recorded_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- View for invoice outstanding
CREATE VIEW invoice_outstanding AS
SELECT
    i.id,
    i.invoice_number,
    i.client_id,
    i.company_id,
    i.billing_month,
    i.total_amount,
    COALESCE(SUM(p.amount), 0) AS total_paid,
    i.total_amount - COALESCE(SUM(p.amount), 0) AS outstanding,
    i.status,
    i.due_date,
    CASE
        WHEN i.due_date IS NULL THEN NULL
        WHEN NOW()::DATE - i.due_date <= 0 THEN 'current'
        WHEN NOW()::DATE - i.due_date BETWEEN 1 AND 30 THEN '0_30'
        WHEN NOW()::DATE - i.due_date BETWEEN 31 AND 60 THEN '31_60'
        WHEN NOW()::DATE - i.due_date BETWEEN 61 AND 90 THEN '61_90'
        ELSE '90_plus'
    END AS aging_bucket,
    GREATEST(0, NOW()::DATE - i.due_date) AS aging_days
FROM invoices i
LEFT JOIN payments p ON p.invoice_id = i.id AND p.deleted_at IS NULL
WHERE i.deleted_at IS NULL
GROUP BY i.id;

-- ============================================================
-- MODULE 12: EXPENSE MANAGEMENT
-- ============================================================

CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID NOT NULL REFERENCES companies(id),
    category expense_category NOT NULL,
    amount NUMERIC(10,2) NOT NULL,
    date DATE NOT NULL,
    description TEXT,
    vendor_name VARCHAR(255),
    invoice_reference VARCHAR(100),
    payment_mode payment_mode,
    approved_by UUID REFERENCES auth.users(id),
    attachment_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- ============================================================
-- RBAC: USER PROFILES
-- ============================================================

CREATE TABLE user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name VARCHAR(255),
    mobile VARCHAR(15),
    role user_role NOT NULL DEFAULT 'hr_executive',
    company_ids UUID[] DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- AUDIT LOG
-- ============================================================

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id),
    action VARCHAR(50) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    record_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================

-- Companies
CREATE INDEX idx_companies_status ON companies(status) WHERE deleted_at IS NULL;

-- Clients
CREATE INDEX idx_clients_company ON clients(company_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_clients_status ON clients(status) WHERE deleted_at IS NULL;

-- Sites
CREATE INDEX idx_sites_client ON sites(client_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_sites_status ON sites(status) WHERE deleted_at IS NULL;

-- Guards
CREATE INDEX idx_guards_status ON guards(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_guards_employee_code ON guards(employee_code);
CREATE INDEX idx_guards_mobile ON guards(mobile);

-- Deployments
CREATE INDEX idx_deployments_guard ON deployments(guard_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_deployments_site ON deployments(site_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_deployments_active ON deployments(is_active) WHERE deleted_at IS NULL;

-- Attendance
CREATE INDEX idx_attendance_guard_date ON attendance(guard_id, date);
CREATE INDEX idx_attendance_site_date ON attendance(site_id, date);
CREATE INDEX idx_attendance_date ON attendance(date);

-- Advances
CREATE INDEX idx_advances_guard ON advances(guard_id) WHERE deleted_at IS NULL;

-- Payroll
CREATE INDEX idx_payroll_entries_guard ON payroll_entries(guard_id);
CREATE INDEX idx_payroll_entries_month ON payroll_entries(payroll_month);
CREATE INDEX idx_payroll_runs_month ON payroll_runs(payroll_month);

-- Invoices
CREATE INDEX idx_invoices_client ON invoices(client_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_invoices_company ON invoices(company_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_invoices_status ON invoices(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_invoices_billing_month ON invoices(billing_month);

-- Payments
CREATE INDEX idx_payments_invoice ON payments(invoice_id) WHERE deleted_at IS NULL;

-- Audit
CREATE INDEX idx_audit_user ON audit_logs(user_id);
CREATE INDEX idx_audit_table ON audit_logs(table_name, record_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at);

-- ============================================================
-- TRIGGERS: updated_at auto-update
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'companies','clients','sites','guards','deployments',
        'attendance','advances','uniform_issuances','payroll_runs',
        'payroll_entries','invoices','payments','expenses','user_profiles'
    ]
    LOOP
        EXECUTE format(
            'CREATE TRIGGER trg_%s_updated_at
             BEFORE UPDATE ON %s
             FOR EACH ROW EXECUTE FUNCTION update_updated_at()',
            t, t
        );
    END LOOP;
END $$;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE guards ENABLE ROW LEVEL SECURITY;
ALTER TABLE deployments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE advances ENABLE ROW LEVEL SECURITY;
ALTER TABLE uniform_issuances ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS user_role AS $$
    SELECT role FROM user_profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Helper to get user accessible company IDs
CREATE OR REPLACE FUNCTION get_user_company_ids()
RETURNS UUID[] AS $$
    SELECT company_ids FROM user_profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Super admin / Owner: full access
CREATE POLICY "super_admin_full_access" ON companies
    USING (get_user_role() IN ('super_admin', 'owner'));

CREATE POLICY "company_scoped_access" ON companies
    USING (
        get_user_role() IN ('super_admin', 'owner')
        OR id = ANY(get_user_company_ids())
    );

-- Audit log: insert by all, read by admins only
CREATE POLICY "audit_insert" ON audit_logs FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "audit_read" ON audit_logs FOR SELECT
    USING (get_user_role() IN ('super_admin', 'owner'));

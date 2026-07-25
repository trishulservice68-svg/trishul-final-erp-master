-- New payslips table — flat, simple, independent of companies
-- Each row = one guard's payslip for one month
-- Safe to re-run (CREATE TABLE IF NOT EXISTS)

CREATE TABLE IF NOT EXISTS payslips (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guard_id UUID NOT NULL REFERENCES guards(id),
    month DATE NOT NULL,
    days_present NUMERIC(4,1) DEFAULT 0,
    days_absent NUMERIC(4,1) DEFAULT 0,
    total_working_days NUMERIC(4,1) DEFAULT 0,
    basic_salary NUMERIC(10,2) DEFAULT 0,
    absent_deduction NUMERIC(10,2) DEFAULT 0,
    advance_deduction NUMERIC(10,2) DEFAULT 0,
    gross_pay NUMERIC(10,2) DEFAULT 0,
    net_pay NUMERIC(10,2) DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(guard_id, month)
);

CREATE INDEX IF NOT EXISTS idx_payslips_month ON payslips(month);
CREATE INDEX IF NOT EXISTS idx_payslips_guard ON payslips(guard_id);

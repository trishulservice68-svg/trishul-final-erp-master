-- Payroll module updates:
-- 1. Change default status of payroll_runs from 'draft' to 'pending'
-- 2. Make company_id nullable in payroll_runs (payslip independent of companies)
-- 3. Drop/recreate unique constraint to allow null company_id
-- 4. Add payroll_run_id to advance_recoveries for tracking recovery source
-- Safe to re-run

-- 1. Change default status
ALTER TABLE payroll_runs
ALTER COLUMN status SET DEFAULT 'pending';

-- 2. Update any existing 'draft' runs to 'pending' for consistency
UPDATE payroll_runs SET status = 'pending' WHERE status = 'draft';

-- 3. Make company_id nullable (payslip module is company-independent)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'payroll_runs' AND column_name = 'company_id' AND is_nullable = 'NO'
    ) THEN
        ALTER TABLE payroll_runs ALTER COLUMN company_id DROP NOT NULL;
    END IF;
END $$;

-- 4. Drop existing unique constraint and recreate with null support
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'payroll_runs_payroll_month_company_id_key'
        AND table_name = 'payroll_runs'
    ) THEN
        ALTER TABLE payroll_runs DROP CONSTRAINT payroll_runs_payroll_month_company_id_key;
    END IF;
END $$;

-- Each payroll_month should only have one run (company_id removed from constraint)
CREATE UNIQUE INDEX IF NOT EXISTS idx_payroll_runs_month_unique ON payroll_runs(payroll_month) WHERE company_id IS NULL;

-- 5. Add payroll_run_id column to advance_recoveries (if not already present)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'advance_recoveries' AND column_name = 'payroll_run_id'
    ) THEN
        ALTER TABLE advance_recoveries ADD COLUMN payroll_run_id UUID REFERENCES payroll_runs(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 6. Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_advance_recoveries_advance ON advance_recoveries(advance_id);
CREATE INDEX IF NOT EXISTS idx_advance_recoveries_payroll ON advance_recoveries(payroll_run_id);

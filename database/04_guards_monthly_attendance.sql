-- ============================================================
-- TRISHUL SECURITY ERP - MIGRATION 04
-- Guard current address + monthly attendance
-- Run this ONCE in the Supabase SQL editor.
-- ============================================================
-- 1. Adds an optional "current address" to guards (the existing
--    address/city/state/pincode fields remain the permanent address).
-- 2. Adds monthly_attendance: one record per guard per month with
--    total working days, present days, absent days, OT hours and a
--    remark. This replaces day-by-day attendance entry; existing
--    daily rows in `attendance` are kept untouched as history.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Guard current address (optional)
-- ------------------------------------------------------------
ALTER TABLE guards ADD COLUMN IF NOT EXISTS current_address TEXT;

-- ------------------------------------------------------------
-- 2. Monthly attendance
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS monthly_attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guard_id UUID NOT NULL REFERENCES guards(id) ON DELETE CASCADE,
    month DATE NOT NULL,                       -- first day of month, e.g. 2026-07-01
    total_working_days NUMERIC(4,1) NOT NULL DEFAULT 26,
    present_days NUMERIC(4,1) NOT NULL DEFAULT 0,
    absent_days NUMERIC(4,1) NOT NULL DEFAULT 0,
    ot_hours NUMERIC(6,2) DEFAULT 0,
    remarks TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (guard_id, month)
);

CREATE INDEX IF NOT EXISTS idx_monthly_attendance_month ON monthly_attendance(month);

ALTER TABLE monthly_attendance ENABLE ROW LEVEL SECURITY;

-- The backend uses the service role key (bypasses RLS). This policy
-- simply allows any authenticated user, matching the app's access model.
DROP POLICY IF EXISTS "monthly_attendance_authenticated" ON monthly_attendance;
CREATE POLICY "monthly_attendance_authenticated" ON monthly_attendance
    USING (auth.uid() IS NOT NULL);

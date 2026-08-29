-- Guard Attendance — Weekly Module
-- New table for recording attendance per guard per week.
-- Weeks are fixed blocks within a month: 1-7, 8-14, 15-21, 22-28, 29-end (week 5).
-- Weekly totals roll up into the existing monthly_attendance table (via backend sync).
-- Safe to re-run (CREATE TABLE IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS weekly_attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guard_id UUID NOT NULL REFERENCES guards(id),
    month DATE NOT NULL,                -- first day of the month (YYYY-MM-01)
    week_number INTEGER NOT NULL CHECK (week_number BETWEEN 1 AND 5),
    total_working_days NUMERIC(4,1) NOT NULL DEFAULT 6,
    present_days NUMERIC(4,1) NOT NULL DEFAULT 0,
    absent_days NUMERIC(4,1) NOT NULL DEFAULT 0,
    ot_hours NUMERIC(6,2) NOT NULL DEFAULT 0,
    remarks TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    UNIQUE (guard_id, month, week_number)
);

CREATE INDEX IF NOT EXISTS idx_weekly_attendance_month ON weekly_attendance(month) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_weekly_attendance_guard ON weekly_attendance(guard_id) WHERE deleted_at IS NULL;

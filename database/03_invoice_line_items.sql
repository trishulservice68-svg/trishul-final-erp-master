-- ============================================================
-- TRISHUL SECURITY ERP - MIGRATION 03
-- Invoice line items + editable header fields
-- Run this ONCE in the Supabase SQL editor.
-- ============================================================
-- Adds support for multi-line-item, Tally-style invoices that
-- match the "Bhoomi Hills May-26" template: arbitrary line rows
-- (Security Guard, Security Supervisor, negative adjustments),
-- remarks, and an optional consignee ("Ship to") override.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Line items table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoice_line_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    description TEXT NOT NULL,
    -- quantity may be negative for adjustment / deduction rows
    quantity NUMERIC(10,2) NOT NULL DEFAULT 0,
    -- display unit shown after the quantity: 'G' guards, 'D' days, etc.
    unit VARCHAR(4) DEFAULT 'G',
    rate NUMERIC(12,2) NOT NULL DEFAULT 0,
    -- amount = quantity * rate, computed in the backend and stored
    amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoice_line_items_invoice
    ON invoice_line_items(invoice_id);

ALTER TABLE invoice_line_items ENABLE ROW LEVEL SECURITY;

-- The backend uses the service role key (bypasses RLS). This policy
-- simply allows any authenticated user, matching the app's access model.
DROP POLICY IF EXISTS "line_items_authenticated" ON invoice_line_items;
CREATE POLICY "line_items_authenticated" ON invoice_line_items
    USING (auth.uid() IS NOT NULL);

-- ------------------------------------------------------------
-- 2. Editable header fields the Bhoomi Hills layout needs
-- ------------------------------------------------------------
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS remarks TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS consignee_name TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS consignee_address TEXT;

-- num_guards / rate_per_guard already DEFAULT 0 and remain for
-- backward-compatible list display; totals are now derived from
-- invoice_line_items in the backend.

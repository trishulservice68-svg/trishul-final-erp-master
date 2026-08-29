export type UserRole =
  | "super_admin"
  | "owner"
  | "hr_executive"
  | "accounts_executive"
  | "operations_manager"
  | "site_supervisor"
  | "client_portal"
  | "guard_portal"

export type EntityStatus = "active" | "inactive"
export type CompanyType = "gst" | "non_gst"
export type ShiftType = "day" | "night" | "rotating"
export type AttendanceStatus = "present" | "absent" | "half_day" | "weekly_off" | "holiday" | "overtime"
export type InvoiceStatus = "draft" | "generated" | "sent" | "paid" | "partially_paid" | "overdue"
export type PaymentMode = "cash" | "cheque" | "neft" | "rtgs" | "upi" | "imps"
export type UniformItem = "shirt" | "pant" | "shoes" | "belt" | "cap" | "id_card"
export type ExpenseCategory = "fuel" | "office" | "uniform_purchase" | "recruitment" | "miscellaneous"

export interface Company {
  id: string
  name: string
  company_type: CompanyType
  gst_number?: string
  pan_number?: string
  bank_name?: string
  account_number?: string
  ifsc_code?: string
  branch_name?: string
  address?: string
  city?: string
  state?: string
  pincode?: string
  phone?: string
  email?: string
  status: EntityStatus
  created_at: string
  updated_at: string
}

export interface Client {
  id: string
  client_code: string
  name: string
  contact_person?: string
  mobile?: string
  email?: string
  billing_address?: string
  billing_city?: string
  billing_state?: string
  billing_pincode?: string
  gst_number?: string
  company_id: string
  companies?: { name: string }
  contract_start_date?: string
  contract_end_date?: string
  billing_cycle: string
  payment_terms_days: number
  status: EntityStatus
  notes?: string
  created_at: string
  updated_at: string
}

export interface Site {
  id: string
  site_code: string
  name: string
  address?: string
  city?: string
  state?: string
  pincode?: string
  client_id: string
  clients?: { name: string; company_id: string }
  guards_required: number
  shift_structure: ShiftType
  status: EntityStatus
  notes?: string
  created_at: string
  updated_at: string
}

export interface Guard {
  id: string
  employee_code: string
  full_name: string
  mobile: string
  aadhaar_number?: string
  pan_number?: string
  date_of_birth?: string
  joining_date: string
  basic_salary: number
  hra: number
  allowance: number
  bank_name?: string
  account_number?: string
  ifsc_code?: string
  uan_number?: string
  esic_number?: string
  address?: string
  current_address?: string
  status: EntityStatus
  created_at: string
}

export interface Deployment {
  id: string
  guard_id: string
  guards?: { full_name: string; employee_code: string }
  site_id: string
  sites?: { name: string; client_id: string }
  shift: ShiftType
  start_date: string
  end_date?: string
  replacement_guard_id?: string
  is_active: boolean
}

export interface Attendance {
  id: string
  guard_id: string
  guards?: { full_name: string; employee_code: string }
  site_id: string
  sites?: { name: string }
  date: string
  shift: ShiftType
  status: AttendanceStatus
  ot_hours: number
  remarks?: string
}

export interface MonthlyAttendance {
  id: string
  guard_id: string
  guards?: { full_name: string; employee_code: string }
  month: string
  total_working_days: number
  present_days: number
  absent_days: number
  ot_hours: number
  remarks?: string
}

export interface WeeklyAttendance {
  id: string
  guard_id: string
  guards?: { full_name: string; employee_code: string }
  month: string
  week_number: number
  total_working_days: number
  present_days: number
  absent_days: number
  ot_hours: number
  remarks?: string
}

export interface Advance {
  id: string
  guard_id: string
  guards?: { full_name: string; employee_code: string }
  date: string
  amount: number
  reason?: string
  recovery_method: "lump_sum" | "installment"
  recovery_installments: number
  recovery_per_month?: number
  total_recovered: number
  balance_outstanding: number
  is_fully_recovered: boolean
}

export interface UniformIssuance {
  id: string
  guard_id: string
  guards?: { full_name: string; employee_code: string }
  item: UniformItem
  quantity: number
  cost_per_unit: number
  total_cost: number
  issue_date: string
  deduction_amount: number
  total_deducted: number
  balance_deduction: number
}

export interface Payslip {
  id: string
  guard_id: string
  guards?: { full_name: string; employee_code: string }
  month: string
  days_present: number
  days_absent: number
  total_working_days: number
  basic_salary: number
  absent_deduction: number
  advance_deduction: number
  gross_pay: number
  net_pay: number
  status: string
  generated_at: string
}

export interface PayrollRun {
  id: string
  payroll_month: string
  company_id: string
  companies?: { name: string }
  total_guards: number
  total_gross: number
  total_deductions: number
  total_net: number
  status: string
  generated_at?: string
}

export interface PayrollEntry {
  id: string
  payroll_run_id: string
  guard_id: string
  guards?: { full_name: string; employee_code: string; bank_name: string; account_number: string; ifsc_code: string }
  days_present: number
  days_absent: number
  gross_salary: number
  advance_deduction: number
  uniform_deduction: number
  pf_deduction: number
  esic_deduction: number
  total_deductions: number
  net_salary: number
}

export interface InvoiceLineItem {
  id?: string
  invoice_id?: string
  description: string
  quantity: number
  unit: string
  rate: number
  amount: number
  sort_order?: number
}

export interface Invoice {
  id: string
  invoice_number: string
  client_id: string
  clients?: {
    name: string
    gst_number?: string
    contact_person?: string
    mobile?: string
    email?: string
    billing_address?: string
    billing_city?: string
    billing_state?: string
    billing_pincode?: string
  }
  company_id: string
  companies?: {
    name: string
    gst_number?: string
    pan_number?: string
    bank_name?: string
    account_number?: string
    ifsc_code?: string
    branch_name?: string
    address?: string
    city?: string
    state?: string
    pincode?: string
    phone?: string
    email?: string
  }
  billing_month: string
  num_guards: number
  rate_per_guard: number
  guard_charges: number
  ot_charges: number
  additional_charges: number
  additional_charges_description?: string
  subtotal: number
  gst_applicable: boolean
  gst_rate?: number
  gst_amount: number
  total_amount: number
  status: InvoiceStatus
  issued_date?: string
  due_date?: string
  remarks?: string
  notes?: string
  consignee_name?: string
  consignee_address?: string
  line_items?: InvoiceLineItem[]
}

export interface Payment {
  id: string
  invoice_id: string
  invoices?: { invoice_number: string; clients?: { name: string } }
  payment_date: string
  amount: number
  payment_mode: PaymentMode
  reference_number?: string
}

export interface Expense {
  id: string
  company_id: string
  companies?: { name: string }
  category: ExpenseCategory
  amount: number
  date: string
  description?: string
  vendor_name?: string
}

export interface DashboardSummary {
  financial: {
    monthly_revenue: number
    collection_received: number
    outstanding_receivables: number
    total_invoices: number
    paid_invoices: number
    payroll_cost: number
    profit_estimate: number
  }
  operational: {
    active_guards: number
    active_clients: number
  }
  charts: {
    revenue_trend: { month: string; invoice_raised: number; amount_received: number }[]
  }
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { toast } from "sonner"
import { Plus, Trash2, RefreshCw } from "lucide-react"
import type { PaginatedResponse, Client, Company, Invoice } from "@/types"

interface InvoiceFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  invoice?: Invoice // when provided, the dialog edits instead of creates
}

interface LineRow {
  description: string
  unit: string
  quantity: string
  rate: string
}

const emptyRow = (): LineRow => ({ description: "", unit: "G", quantity: "", rate: "" })

interface HeaderForm {
  client_id: string
  company_id: string
  billing_month: string
  invoice_number: string
  issued_date: string
  payment_terms_days: string
  remarks: string
  notes: string
  consignee_name: string
  consignee_address: string
}

const defaultHeader = (): HeaderForm => ({
  client_id: "",
  company_id: "",
  billing_month: new Date().toISOString().slice(0, 7), // YYYY-MM
  invoice_number: "",
  issued_date: new Date().toISOString().split("T")[0],
  payment_terms_days: "30",
  remarks: "",
  notes: "",
  consignee_name: "",
  consignee_address: "",
})

export function InvoiceFormDialog({ open, onOpenChange, onSuccess, invoice }: InvoiceFormDialogProps) {
  const isEdit = !!invoice
  const [loading, setLoading] = useState(false)
  const [prefilling, setPrefilling] = useState(false)
  const [header, setHeader] = useState<HeaderForm>(defaultHeader())
  const [rows, setRows] = useState<LineRow[]>([emptyRow()])

  const { data: clients } = useQuery({
    queryKey: ["clients-list"],
    queryFn: () => api.get<PaginatedResponse<Client>>("/clients/?page=1&page_size=100"),
  })

  const { data: companies } = useQuery({
    queryKey: ["companies-list"],
    queryFn: () => api.get<Company[]>("/companies/"),
  })

  // Hydrate form when opening (edit -> from invoice, create -> defaults)
  useEffect(() => {
    if (!open) return
    if (invoice) {
      setHeader({
        client_id: invoice.client_id,
        company_id: invoice.company_id,
        billing_month: invoice.billing_month?.slice(0, 7) ?? new Date().toISOString().slice(0, 7),
        invoice_number: invoice.invoice_number ?? "",
        issued_date: invoice.issued_date?.slice(0, 10) ?? new Date().toISOString().split("T")[0],
        payment_terms_days: "30",
        remarks: invoice.remarks ?? "",
        notes: invoice.notes ?? "",
        consignee_name: invoice.consignee_name ?? "",
        consignee_address: invoice.consignee_address ?? "",
      })
      const lineRows = (invoice.line_items ?? []).map((li) => ({
        description: li.description,
        unit: li.unit || "G",
        quantity: String(li.quantity),
        rate: String(li.rate),
      }))
      setRows(lineRows.length ? lineRows : [emptyRow()])
    } else {
      setHeader(defaultHeader())
      setRows([emptyRow()])
    }
  }, [open, invoice])

  const setH = (field: keyof HeaderForm, value: string) =>
    setHeader((f) => ({ ...f, [field]: value }))

  const setRow = (i: number, field: keyof LineRow, value: string) =>
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)))

  const addRow = () => setRows((rs) => [...rs, emptyRow()])
  const removeRow = (i: number) => setRows((rs) => (rs.length > 1 ? rs.filter((_, idx) => idx !== i) : rs))

  const lineAmount = (r: LineRow) => (parseFloat(r.quantity || "0") || 0) * (parseFloat(r.rate || "0") || 0)

  const subtotal = rows.reduce((sum, r) => sum + lineAmount(r), 0)
  const selectedCompany = companies?.find((c) => c.id === header.company_id)
  const gstApplicable = selectedCompany?.company_type === "gst"
  const gstAmount = gstApplicable ? subtotal * 0.18 : 0
  const total = subtotal + gstAmount

  const prefill = async () => {
    if (!header.client_id) {
      toast.error("Select a client first")
      return
    }
    setPrefilling(true)
    try {
      const res = await api.get<{ line_items: { description: string; quantity: number; unit: string; rate: number }[]; active_guards: number }>(
        `/invoices/prefill?client_id=${header.client_id}`
      )
      if (!res.line_items?.length) {
        toast.info("No active deployments found for this client")
        return
      }
      const prefRows: LineRow[] = res.line_items.map((li) => ({
        description: li.description,
        unit: li.unit || "G",
        quantity: String(li.quantity),
        rate: li.rate ? String(li.rate) : "",
      }))
      // Merge into any existing non-empty rows
      setRows((rs) => {
        const existing = rs.filter((r) => r.description.trim() || r.quantity || r.rate)
        return [...existing, ...prefRows]
      })
      toast.success(`Prefilled ${res.active_guards} active guard(s)`, {
        description: "Enter the rate per guard to complete the line.",
      })
    } catch (err) {
      toast.error("Prefill failed", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setPrefilling(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!header.client_id || !header.company_id) {
      toast.error("Client and company are required")
      return
    }
    const validRows = rows.filter((r) => r.description.trim() !== "")
    if (validRows.length === 0) {
      toast.error("Add at least one line item with a description")
      return
    }

    const line_items = validRows.map((r, idx) => ({
      description: r.description.trim(),
      unit: r.unit || "G",
      quantity: parseFloat(r.quantity || "0") || 0,
      rate: parseFloat(r.rate || "0") || 0,
      sort_order: idx,
    }))

    const body = {
      client_id: header.client_id,
      company_id: header.company_id,
      billing_month: header.billing_month,
      invoice_number: header.invoice_number.trim() || undefined,
      issued_date: header.issued_date || undefined,
      payment_terms_days: parseInt(header.payment_terms_days || "30"),
      remarks: header.remarks || undefined,
      notes: header.notes || undefined,
      consignee_name: header.consignee_name || undefined,
      consignee_address: header.consignee_address || undefined,
      line_items,
    }

    setLoading(true)
    try {
      if (isEdit && invoice) {
        const res = await api.put<Invoice>(`/invoices/${invoice.id}`, body)
        toast.success(`Invoice ${res.invoice_number} updated`, {
          description: `Total: ₹${res.total_amount?.toLocaleString("en-IN")}`,
        })
      } else {
        const res = await api.post<Invoice>("/invoices/", body)
        toast.success(`Invoice ${res.invoice_number} created`, {
          description: `Total: ₹${res.total_amount?.toLocaleString("en-IN")}`,
        })
      }
      onSuccess()
      onOpenChange(false)
    } catch (err) {
      toast.error(isEdit ? "Failed to update invoice" : "Failed to create invoice", {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Invoice" : "Generate Invoice"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Header fields */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={header.client_id} onValueChange={(v) => setH("client_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                <SelectContent>
                  {clients?.items.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Billing Company</Label>
              <Select value={header.company_id} onValueChange={(v) => setH("company_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select company" /></SelectTrigger>
                <SelectContent>
                  {companies?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} {c.company_type === "gst" ? "(GST)" : "(Non-GST)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Invoice Number</Label>
              <Input
                value={header.invoice_number}
                onChange={(e) => setH("invoice_number", e.target.value)}
                placeholder="Auto (e.g. 013/26-27)"
              />
            </div>

            <div className="space-y-2">
              <Label>Billing Month</Label>
              <Input required type="month" value={header.billing_month} onChange={(e) => setH("billing_month", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Invoice Date</Label>
              <Input type="date" value={header.issued_date} onChange={(e) => setH("issued_date", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Payment Terms (days)</Label>
              <Input type="number" min="1" value={header.payment_terms_days} onChange={(e) => setH("payment_terms_days", e.target.value)} />
            </div>
          </div>

          {/* Line items editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Line Items</Label>
              <Button type="button" variant="outline" size="sm" onClick={prefill} disabled={prefilling}>
                <RefreshCw className={`h-3.5 w-3.5 ${prefilling ? "animate-spin" : ""}`} />
                {prefilling ? "Prefilling…" : "Prefill from active deployments"}
              </Button>
            </div>

            <div className="rounded-md border">
              <div className="grid grid-cols-[1fr_64px_88px_104px_104px_36px] gap-2 border-b bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground">
                <span>Description</span>
                <span>Unit</span>
                <span className="text-right">Qty</span>
                <span className="text-right">Rate</span>
                <span className="text-right">Amount</span>
                <span />
              </div>
              {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-[1fr_64px_88px_104px_104px_36px] items-center gap-2 px-3 py-2">
                  <Input
                    value={r.description}
                    onChange={(e) => setRow(i, "description", e.target.value)}
                    placeholder="e.g. Security Guard"
                    className="h-8"
                  />
                  <Select value={r.unit} onValueChange={(v) => setRow(i, "unit", v)}>
                    <SelectTrigger className="h-8 px-2"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="G">G</SelectItem>
                      <SelectItem value="D">D</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    step="0.01"
                    value={r.quantity}
                    onChange={(e) => setRow(i, "quantity", e.target.value)}
                    placeholder="0"
                    className="h-8 text-right"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    value={r.rate}
                    onChange={(e) => setRow(i, "rate", e.target.value)}
                    placeholder="0.00"
                    className="h-8 text-right"
                  />
                  <span className="text-right text-sm tabular">
                    {lineAmount(r).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeRow(i)}>
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </div>
              ))}
              <div className="border-t px-3 py-2">
                <Button type="button" variant="ghost" size="sm" onClick={addRow}>
                  <Plus className="h-3.5 w-3.5" /> Add line
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Tip: use a negative quantity for deductions or adjustments (e.g. −3).
            </p>
          </div>

          <div className="space-y-2">
            <Label>Remarks (appears on the invoice)</Label>
            <Textarea
              value={header.remarks}
              onChange={(e) => setH("remarks", e.target.value)}
              placeholder="e.g. BEING SECURITY SERVICES FOR THE MONTH OF MAY 26"
              rows={2}
            />
          </div>

          {/* Totals */}
          <div className="rounded-md border bg-muted/40 p-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>₹{subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
            </div>
            {gstApplicable && (
              <div className="flex justify-between text-amber-600">
                <span>GST (18%)</span>
                <span>₹{gstAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold border-t pt-1">
              <span>Total</span>
              <span>₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving…" : isEdit ? "Save Changes" : "Generate Invoice"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

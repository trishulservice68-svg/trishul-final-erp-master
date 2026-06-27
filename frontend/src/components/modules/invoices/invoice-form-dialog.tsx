"use client"

import { useState } from "react"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useQuery } from "@tanstack/react-query"
import { api, API_BASE_URL } from "@/lib/api"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import type { PaginatedResponse, Client, Company } from "@/types"

interface InvoiceFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

const defaultForm = {
  client_id: "",
  company_id: "",
  billing_month: new Date().toISOString().slice(0, 7), // YYYY-MM
  num_guards: "",
  rate_per_guard: "",
  ot_charges: "0",
  additional_charges: "0",
  additional_charges_description: "",
  payment_terms_days: "30",
}

export function InvoiceFormDialog({ open, onOpenChange, onSuccess }: InvoiceFormDialogProps) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(defaultForm)

  const { data: clients } = useQuery({
    queryKey: ["clients-list"],
    queryFn: () => api.get<PaginatedResponse<Client>>("/clients/?page=1&page_size=100"),
  })

  const { data: companies } = useQuery({
    queryKey: ["companies-list"],
    queryFn: () => api.get<Company[]>("/companies/"),
  })

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  // Compute preview totals
  const guards = parseInt(form.num_guards || "0")
  const rate = parseFloat(form.rate_per_guard || "0")
  const ot = parseFloat(form.ot_charges || "0")
  const extra = parseFloat(form.additional_charges || "0")
  const subtotal = guards * rate + ot + extra
  const selectedCompany = companies?.find((c) => c.id === form.company_id)
  const gstApplicable = selectedCompany?.company_type === "gst"
  const gstAmount = gstApplicable ? subtotal * 0.18 : 0
  const total = subtotal + gstAmount

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.client_id || !form.company_id || !form.num_guards || !form.rate_per_guard) {
      toast.error("Client, company, guard count, and rate are required")
      return
    }
    setLoading(true)
    try {
      // The invoice endpoint uses query params, not JSON body
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()

      const params = new URLSearchParams({
        client_id: form.client_id,
        company_id: form.company_id,
        billing_month: form.billing_month,
        num_guards: form.num_guards,
        rate_per_guard: form.rate_per_guard,
        ot_charges: form.ot_charges || "0",
        additional_charges: form.additional_charges || "0",
        payment_terms_days: form.payment_terms_days || "30",
        ...(form.additional_charges_description
          ? { additional_charges_description: form.additional_charges_description }
          : {}),
      })

      const res = await fetch(`${API_BASE_URL}/invoices/?${params.toString()}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
      })

      const result = await res.json()
      if (!res.ok) throw new Error(result.detail || "Failed to create invoice")

      toast.success(`Invoice ${result.invoice_number} created`, {
        description: `Total: ₹${result.total_amount?.toLocaleString("en-IN")}`,
      })
      onSuccess()
      onOpenChange(false)
      setForm(defaultForm)
    } catch (err) {
      toast.error("Failed to create invoice", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Generate Invoice</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-2">
              <Label>Client</Label>
              <Select value={form.client_id} onValueChange={(v) => update("client_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                <SelectContent>
                  {clients?.items.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="col-span-2 space-y-2">
              <Label>Billing Company</Label>
              <Select value={form.company_id} onValueChange={(v) => update("company_id", v)}>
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
              <Label>Billing Month</Label>
              <Input required type="month" value={form.billing_month} onChange={(e) => update("billing_month", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Payment Terms (days)</Label>
              <Input type="number" min="1" value={form.payment_terms_days} onChange={(e) => update("payment_terms_days", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>No. of Guards</Label>
              <Input required type="number" min="1" value={form.num_guards} onChange={(e) => update("num_guards", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Rate Per Guard (₹/month)</Label>
              <Input required type="number" min="1" value={form.rate_per_guard} onChange={(e) => update("rate_per_guard", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>OT Charges (₹)</Label>
              <Input type="number" min="0" value={form.ot_charges} onChange={(e) => update("ot_charges", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Additional Charges (₹)</Label>
              <Input type="number" min="0" value={form.additional_charges} onChange={(e) => update("additional_charges", e.target.value)} />
            </div>

            <div className="col-span-2 space-y-2">
              <Label>Additional Charges Description</Label>
              <Input value={form.additional_charges_description} onChange={(e) => update("additional_charges_description", e.target.value)} placeholder="e.g. Festival allowance" />
            </div>

            {subtotal > 0 && (
              <div className="col-span-2 rounded-md border bg-muted/40 p-3 text-sm space-y-1">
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
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Creating…" : "Generate Invoice"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

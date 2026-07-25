"use client"

import { useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import { api } from "@/lib/api"
import { toast } from "sonner"
import type { Company, Client } from "@/types"

interface ClientFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  client?: Client
}

const initialForm = {
  name: "",
  contact_person: "",
  mobile: "",
  email: "",
  billing_address: "",
  billing_city: "",
  billing_state: "",
  billing_pincode: "",
  gst_number: "",
  company_id: "",
  contract_start_date: "",
  contract_end_date: "",
  billing_cycle: "monthly",
  payment_terms_days: "30",
  notes: "",
}

export function ClientFormDialog({ open, onOpenChange, onSuccess, client }: ClientFormDialogProps) {
  const isEdit = !!client
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ ...initialForm })

  const { data: companies } = useQuery({
    queryKey: ["companies-active"],
    queryFn: () => api.get<Company[]>("/companies/?status=active"),
  })

  useEffect(() => {
    if (!open) return
    if (client) {
      setForm({
        name: client.name ?? "",
        contact_person: client.contact_person ?? "",
        mobile: client.mobile ?? "",
        email: client.email ?? "",
        billing_address: client.billing_address ?? "",
        billing_city: client.billing_city ?? "",
        billing_state: client.billing_state ?? "",
        billing_pincode: client.billing_pincode ?? "",
        gst_number: client.gst_number ?? "",
        company_id: client.company_id ?? "",
        contract_start_date: client.contract_start_date?.slice(0, 10) ?? "",
        contract_end_date: client.contract_end_date?.slice(0, 10) ?? "",
        billing_cycle: client.billing_cycle ?? "monthly",
        payment_terms_days: String(client.payment_terms_days ?? "30"),
        notes: client.notes ?? "",
      })
    } else {
      setForm({ ...initialForm })
    }
  }, [open, client])

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const body = {
        ...form,
        payment_terms_days: parseInt(form.payment_terms_days || "30"),
        contract_start_date: form.contract_start_date || null,
        contract_end_date: form.contract_end_date || null,
      }
      if (isEdit && client) {
        await api.put(`/clients/${client.id}`, body)
        toast.success("Client updated successfully")
      } else {
        await api.post("/clients/", body)
        toast.success("Client added successfully")
      }
      onSuccess()
      onOpenChange(false)
      if (!isEdit) setForm({ ...initialForm })
    } catch (err) {
      toast.error(isEdit ? "Failed to update client" : "Failed to add client", {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Client" : "Add New Client"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update client details." : "Enter client details. Client code will be auto-generated."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Basic Info */}
            <div className="col-span-2 space-y-2">
              <Label>Client Name *</Label>
              <Input required value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. ABC Enterprises" />
            </div>
            <div className="space-y-2">
              <Label>Contact Person</Label>
              <Input value={form.contact_person} onChange={(e) => update("contact_person", e.target.value)} placeholder="e.g. Rajesh Kumar" />
            </div>
            <div className="space-y-2">
              <Label>Mobile</Label>
              <Input value={form.mobile} onChange={(e) => update("mobile", e.target.value)} placeholder="e.g. 9876543210" />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="e.g. client@example.com" />
            </div>
            <div className="space-y-2">
              <Label>GST Number</Label>
              <Input value={form.gst_number} onChange={(e) => update("gst_number", e.target.value)} placeholder="e.g. 09AAACB1234F1Z5" />
            </div>

            {/* Company Assignment */}
            <div className="col-span-2 space-y-2">
              <Label>Assign to Company *</Label>
              <Select required value={form.company_id} onValueChange={(v) => update("company_id", v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a company" />
                </SelectTrigger>
                <SelectContent>
                  {companies?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Billing Address */}
            <div className="col-span-2 space-y-2">
              <Label>Billing Address</Label>
              <Input value={form.billing_address} onChange={(e) => update("billing_address", e.target.value)} placeholder="Full address" />
            </div>
            <div className="space-y-2">
              <Label>City</Label>
              <Input value={form.billing_city} onChange={(e) => update("billing_city", e.target.value)} placeholder="e.g. Noida" />
            </div>
            <div className="space-y-2">
              <Label>State</Label>
              <Input value={form.billing_state} onChange={(e) => update("billing_state", e.target.value)} placeholder="e.g. Uttar Pradesh" />
            </div>
            <div className="space-y-2">
              <Label>Pincode</Label>
              <Input value={form.billing_pincode} onChange={(e) => update("billing_pincode", e.target.value)} placeholder="e.g. 201301" />
            </div>

            {/* Contract */}
            <div className="space-y-2">
              <Label>Contract Start Date</Label>
              <Input type="date" value={form.contract_start_date} onChange={(e) => update("contract_start_date", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Contract End Date</Label>
              <Input type="date" value={form.contract_end_date} onChange={(e) => update("contract_end_date", e.target.value)} />
            </div>

            {/* Billing */}
            <div className="space-y-2">
              <Label>Billing Cycle</Label>
              <Select value={form.billing_cycle} onValueChange={(v) => update("billing_cycle", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="bimonthly">Bi-Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Payment Terms (days)</Label>
              <Input type="number" value={form.payment_terms_days} onChange={(e) => update("payment_terms_days", e.target.value)} />
            </div>

            {/* Notes */}
            <div className="col-span-2 space-y-2">
              <Label>Notes</Label>
              <Input value={form.notes} onChange={(e) => update("notes", e.target.value)} placeholder="Any additional notes…" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !form.company_id}>
              {loading ? "Saving…" : isEdit ? "Save Changes" : "Save Client"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { api } from "@/lib/api"
import { toast } from "sonner"
import type { Company } from "@/types"

interface CompanyFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  company?: Company
}

const defaultForm = {
  name: "",
  company_type: "non_gst",
  status: "active",
  gst_number: "",
  pan_number: "",
  bank_name: "",
  account_number: "",
  ifsc_code: "",
  branch_name: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  phone: "",
  email: "",
}

export function CompanyFormDialog({ open, onOpenChange, onSuccess, company }: CompanyFormDialogProps) {
  const isEdit = !!company
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(defaultForm)

  useEffect(() => {
    if (!open) return
    if (company) {
      setForm({
        name: company.name ?? "",
        company_type: company.company_type ?? "non_gst",
        status: company.status ?? "active",
        gst_number: company.gst_number ?? "",
        pan_number: company.pan_number ?? "",
        bank_name: company.bank_name ?? "",
        account_number: company.account_number ?? "",
        ifsc_code: company.ifsc_code ?? "",
        branch_name: company.branch_name ?? "",
        address: company.address ?? "",
        city: company.city ?? "",
        state: company.state ?? "",
        pincode: company.pincode ?? "",
        phone: company.phone ?? "",
        email: company.email ?? "",
      })
    } else {
      setForm(defaultForm)
    }
  }, [open, company])

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const body = {
        name: form.name,
        company_type: form.company_type,
        status: form.status,
        gst_number: form.gst_number || undefined,
        pan_number: form.pan_number || undefined,
        bank_name: form.bank_name || undefined,
        account_number: form.account_number || undefined,
        ifsc_code: form.ifsc_code || undefined,
        branch_name: form.branch_name || undefined,
        address: form.address || undefined,
        city: form.city || undefined,
        state: form.state || undefined,
        pincode: form.pincode || undefined,
        phone: form.phone || undefined,
        email: form.email || undefined,
      }
      if (isEdit && company) {
        await api.put(`/companies/${company.id}`, body)
        toast.success("Company updated successfully")
      } else {
        await api.post("/companies/", body)
        toast.success("Company added successfully")
      }
      onSuccess()
      onOpenChange(false)
      if (!isEdit) setForm(defaultForm)
    } catch (err) {
      toast.error(isEdit ? "Failed to update company" : "Failed to add company", {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Company" : "Add New Company"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Basic Info */}
            <div className="col-span-2 space-y-2">
              <Label>Company Name *</Label>
              <Input required value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. Amit Singh" />
            </div>
            <div className="space-y-2">
              <Label>Company Type</Label>
              <Select value={form.company_type} onValueChange={(v) => update("company_type", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gst">GST Registered</SelectItem>
                  <SelectItem value="non_gst">Non-GST</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => update("status", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>GST Number</Label>
              <Input value={form.gst_number} onChange={(e) => update("gst_number", e.target.value)} placeholder="e.g. 09AAACB1234F1Z5" />
            </div>
            <div className="space-y-2">
              <Label>PAN Number</Label>
              <Input value={form.pan_number} onChange={(e) => update("pan_number", e.target.value)} placeholder="e.g. ABCDE1234F" />
            </div>

            {/* Contact Info */}
            <div className="col-span-2 space-y-2">
              <Label>Address</Label>
              <Input value={form.address} onChange={(e) => update("address", e.target.value)} placeholder="Full address" />
            </div>
            <div className="space-y-2">
              <Label>City</Label>
              <Input value={form.city} onChange={(e) => update("city", e.target.value)} placeholder="e.g. Noida" />
            </div>
            <div className="space-y-2">
              <Label>State</Label>
              <Input value={form.state} onChange={(e) => update("state", e.target.value)} placeholder="e.g. Uttar Pradesh" />
            </div>
            <div className="space-y-2">
              <Label>Pincode</Label>
              <Input value={form.pincode} onChange={(e) => update("pincode", e.target.value)} placeholder="e.g. 201301" />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="e.g. 9876543210" />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="e.g. company@example.com" />
            </div>

            {/* Bank Details */}
            <div className="col-span-2">
              <h4 className="text-sm font-medium text-muted-foreground">Bank Details</h4>
            </div>
            <div className="space-y-2">
              <Label>Bank Name</Label>
              <Input value={form.bank_name} onChange={(e) => update("bank_name", e.target.value)} placeholder="e.g. State Bank of India" />
            </div>
            <div className="space-y-2">
              <Label>Account Number</Label>
              <Input value={form.account_number} onChange={(e) => update("account_number", e.target.value)} placeholder="e.g. 12345678901" />
            </div>
            <div className="space-y-2">
              <Label>IFSC Code</Label>
              <Input value={form.ifsc_code} onChange={(e) => update("ifsc_code", e.target.value)} placeholder="e.g. SBIN0001234" />
            </div>
            <div className="space-y-2">
              <Label>Branch Name</Label>
              <Input value={form.branch_name} onChange={(e) => update("branch_name", e.target.value)} placeholder="e.g. Sector 62, Noida" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving…" : isEdit ? "Save Changes" : "Save Company"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

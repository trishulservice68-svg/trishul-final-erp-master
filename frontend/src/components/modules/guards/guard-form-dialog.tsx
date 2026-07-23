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
import { api } from "@/lib/api"
import { toast } from "sonner"
import type { Guard } from "@/types"

interface GuardFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  guard?: Guard // when provided, the dialog edits instead of creates
}

const defaultForm = {
  full_name: "",
  mobile: "",
  aadhaar_number: "",
  joining_date: "",
  basic_salary: "",
  hra: "",
  allowance: "",
  bank_name: "",
  account_number: "",
  ifsc_code: "",
  address: "",
  current_address: "",
}

export function GuardFormDialog({ open, onOpenChange, onSuccess, guard }: GuardFormDialogProps) {
  const isEdit = !!guard
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(defaultForm)

  useEffect(() => {
    if (!open) return
    if (guard) {
      setForm({
        full_name: guard.full_name ?? "",
        mobile: guard.mobile ?? "",
        aadhaar_number: guard.aadhaar_number ?? "",
        joining_date: guard.joining_date?.slice(0, 10) ?? "",
        basic_salary: guard.basic_salary != null ? String(guard.basic_salary) : "",
        hra: guard.hra != null ? String(guard.hra) : "",
        allowance: guard.allowance != null ? String(guard.allowance) : "",
        bank_name: guard.bank_name ?? "",
        account_number: guard.account_number ?? "",
        ifsc_code: guard.ifsc_code ?? "",
        address: guard.address ?? "",
        current_address: guard.current_address ?? "",
      })
    } else {
      setForm(defaultForm)
    }
  }, [open, guard])

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const body = {
        full_name: form.full_name,
        mobile: form.mobile,
        aadhaar_number: form.aadhaar_number || undefined,
        joining_date: form.joining_date,
        basic_salary: parseFloat(form.basic_salary || "0"),
        hra: parseFloat(form.hra || "0"),
        allowance: parseFloat(form.allowance || "0"),
        bank_name: form.bank_name || undefined,
        account_number: form.account_number || undefined,
        ifsc_code: form.ifsc_code || undefined,
        address: form.address || undefined,
        current_address: form.current_address || undefined,
      }
      if (isEdit && guard) {
        await api.put(`/guards/${guard.id}`, body)
        toast.success("Guard updated successfully")
      } else {
        await api.post("/guards/", body)
        toast.success("Guard added successfully")
      }
      onSuccess()
      onOpenChange(false)
      if (!isEdit) setForm(defaultForm)
    } catch (err) {
      toast.error(isEdit ? "Failed to update guard" : "Failed to add guard", {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Guard" : "Add New Guard"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-2">
              <Label>Full Name</Label>
              <Input required value={form.full_name} onChange={(e) => update("full_name", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Mobile Number</Label>
              <Input required value={form.mobile} onChange={(e) => update("mobile", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Aadhaar Number</Label>
              <Input value={form.aadhaar_number} onChange={(e) => update("aadhaar_number", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Joining Date</Label>
              <Input required type="date" value={form.joining_date} onChange={(e) => update("joining_date", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Basic Salary (₹)</Label>
              <Input required type="number" value={form.basic_salary} onChange={(e) => update("basic_salary", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>HRA (₹)</Label>
              <Input type="number" value={form.hra} onChange={(e) => update("hra", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Allowance (₹)</Label>
              <Input type="number" value={form.allowance} onChange={(e) => update("allowance", e.target.value)} />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Permanent Address (optional)</Label>
              <Textarea value={form.address} onChange={(e) => update("address", e.target.value)} rows={2} placeholder="Home / permanent address" />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Current Address (optional)</Label>
              <Textarea value={form.current_address} onChange={(e) => update("current_address", e.target.value)} rows={2} placeholder="Where the guard currently stays" />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Bank Name</Label>
              <Input value={form.bank_name} onChange={(e) => update("bank_name", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Account Number</Label>
              <Input value={form.account_number} onChange={(e) => update("account_number", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>IFSC Code</Label>
              <Input value={form.ifsc_code} onChange={(e) => update("ifsc_code", e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving…" : isEdit ? "Save Changes" : "Save Guard"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

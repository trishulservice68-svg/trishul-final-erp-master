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
import { api } from "@/lib/api"
import { toast } from "sonner"

interface GuardFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function GuardFormDialog({ open, onOpenChange, onSuccess }: GuardFormDialogProps) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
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
  })

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post("/guards/", {
        ...form,
        basic_salary: parseFloat(form.basic_salary || "0"),
        hra: parseFloat(form.hra || "0"),
        allowance: parseFloat(form.allowance || "0"),
      })
      toast.success("Guard added successfully")
      onSuccess()
      onOpenChange(false)
      setForm({ full_name: "", mobile: "", aadhaar_number: "", joining_date: "", basic_salary: "", hra: "", allowance: "", bank_name: "", account_number: "", ifsc_code: "" })
    } catch (err) {
      toast.error("Failed to add guard", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add New Guard</DialogTitle>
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
              {loading ? "Saving…" : "Save Guard"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

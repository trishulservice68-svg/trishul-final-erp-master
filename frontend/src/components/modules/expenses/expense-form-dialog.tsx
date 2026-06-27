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
import type { Company } from "@/types"

interface ExpenseFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

const EXPENSE_CATEGORIES = [
  { value: "fuel", label: "Fuel" },
  { value: "office", label: "Office" },
  { value: "uniform_purchase", label: "Uniform Purchase" },
  { value: "recruitment", label: "Recruitment" },
  { value: "miscellaneous", label: "Miscellaneous" },
]

const defaultForm = {
  company_id: "",
  category: "miscellaneous",
  amount: "",
  date: new Date().toISOString().split("T")[0],
  description: "",
  vendor_name: "",
}

export function ExpenseFormDialog({ open, onOpenChange, onSuccess }: ExpenseFormDialogProps) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(defaultForm)

  const { data: companies } = useQuery({
    queryKey: ["companies-list"],
    queryFn: () => api.get<Company[]>("/companies/"),
  })

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.company_id || !form.amount) {
      toast.error("Company and amount are required")
      return
    }
    setLoading(true)
    try {
      await api.post("/expenses/", {
        company_id: form.company_id,
        category: form.category,
        amount: parseFloat(form.amount),
        date: form.date,
        description: form.description || undefined,
        vendor_name: form.vendor_name || undefined,
      })
      toast.success("Expense recorded successfully")
      onSuccess()
      onOpenChange(false)
      setForm(defaultForm)
    } catch (err) {
      toast.error("Failed to record expense", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Expense</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-2">
              <Label>Company</Label>
              <Select value={form.company_id} onValueChange={(v) => update("company_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select company" /></SelectTrigger>
                <SelectContent>
                  {companies?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => update("category", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Date</Label>
              <Input required type="date" value={form.date} onChange={(e) => update("date", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Amount (₹)</Label>
              <Input required type="number" min="1" step="0.01" value={form.amount} onChange={(e) => update("amount", e.target.value)} placeholder="e.g. 1500" />
            </div>

            <div className="space-y-2">
              <Label>Vendor Name (optional)</Label>
              <Input value={form.vendor_name} onChange={(e) => update("vendor_name", e.target.value)} placeholder="e.g. Indian Oil, Amazon" />
            </div>

            <div className="col-span-2 space-y-2">
              <Label>Description (optional)</Label>
              <Textarea
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Brief description of the expense…"
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Saving…" : "Add Expense"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

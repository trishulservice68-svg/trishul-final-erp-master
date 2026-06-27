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
import { api } from "@/lib/api"
import { toast } from "sonner"
import type { PaginatedResponse, Guard } from "@/types"

interface UniformFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

const UNIFORM_ITEMS = [
  { value: "shirt", label: "Shirt" },
  { value: "pant", label: "Pant" },
  { value: "shoes", label: "Shoes" },
  { value: "belt", label: "Belt" },
  { value: "cap", label: "Cap" },
  { value: "id_card", label: "ID Card" },
]

const defaultForm = {
  guard_id: "",
  item: "shirt",
  quantity: "1",
  cost_per_unit: "",
  issue_date: new Date().toISOString().split("T")[0],
  deduction_amount: "",
}

export function UniformFormDialog({ open, onOpenChange, onSuccess }: UniformFormDialogProps) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(defaultForm)

  const { data: guards } = useQuery({
    queryKey: ["guards-list"],
    queryFn: () => api.get<PaginatedResponse<Guard>>("/guards/?page=1&page_size=100"),
  })

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  const totalCost = parseFloat(form.cost_per_unit || "0") * parseInt(form.quantity || "1")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.guard_id || !form.cost_per_unit) {
      toast.error("Guard and cost per unit are required")
      return
    }
    setLoading(true)
    try {
      await api.post("/uniforms/", {
        guard_id: form.guard_id,
        item: form.item,
        quantity: parseInt(form.quantity || "1"),
        cost_per_unit: parseFloat(form.cost_per_unit),
        total_cost: totalCost,
        issue_date: form.issue_date,
        deduction_amount: parseFloat(form.deduction_amount || "0") || totalCost,
      })
      toast.success("Uniform item issued successfully")
      onSuccess()
      onOpenChange(false)
      setForm(defaultForm)
    } catch (err) {
      toast.error("Failed to issue uniform", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Issue Uniform Item</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-2">
              <Label>Guard</Label>
              <Select value={form.guard_id} onValueChange={(v) => update("guard_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select guard" /></SelectTrigger>
                <SelectContent>
                  {guards?.items.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.employee_code} – {g.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Item</Label>
              <Select value={form.item} onValueChange={(v) => update("item", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {UNIFORM_ITEMS.map((i) => (
                    <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Issue Date</Label>
              <Input required type="date" value={form.issue_date} onChange={(e) => update("issue_date", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Quantity</Label>
              <Input required type="number" min="1" value={form.quantity} onChange={(e) => update("quantity", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Cost Per Unit (₹)</Label>
              <Input required type="number" min="1" value={form.cost_per_unit} onChange={(e) => update("cost_per_unit", e.target.value)} placeholder="e.g. 500" />
            </div>

            <div className="space-y-2">
              <Label>Monthly Deduction (₹)</Label>
              <Input type="number" min="0" value={form.deduction_amount} onChange={(e) => update("deduction_amount", e.target.value)} placeholder={`Default: full ₹${totalCost.toFixed(0)}`} />
            </div>

            {totalCost > 0 && (
              <div className="col-span-2 rounded-md bg-muted p-3 text-sm">
                <span className="text-muted-foreground">Total cost: </span>
                <span className="font-semibold">₹{totalCost.toFixed(2)}</span>
                {form.deduction_amount && (
                  <>
                    <span className="text-muted-foreground ml-4">Deducted from payroll: </span>
                    <span className="font-semibold">₹{parseFloat(form.deduction_amount).toFixed(2)}/month</span>
                  </>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Issuing…" : "Issue Item"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

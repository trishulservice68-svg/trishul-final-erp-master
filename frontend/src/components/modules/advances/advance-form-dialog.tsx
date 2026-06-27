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
import type { PaginatedResponse, Guard } from "@/types"

interface AdvanceFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

const defaultForm = {
  guard_id: "",
  date: new Date().toISOString().split("T")[0],
  amount: "",
  reason: "",
  recovery_method: "installment",
  recovery_installments: "3",
}

export function AdvanceFormDialog({ open, onOpenChange, onSuccess }: AdvanceFormDialogProps) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(defaultForm)

  const { data: guards } = useQuery({
    queryKey: ["guards-list"],
    queryFn: () => api.get<PaginatedResponse<Guard>>("/guards/?page=1&page_size=100"),
  })

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.guard_id || !form.amount) {
      toast.error("Guard and amount are required")
      return
    }
    setLoading(true)
    try {
      await api.post("/advances/", {
        guard_id: form.guard_id,
        date: form.date,
        amount: parseFloat(form.amount),
        reason: form.reason || undefined,
        recovery_method: form.recovery_method,
        recovery_installments: form.recovery_method === "installment"
          ? parseInt(form.recovery_installments || "1")
          : 1,
      })
      toast.success("Advance recorded successfully")
      onSuccess()
      onOpenChange(false)
      setForm(defaultForm)
    } catch (err) {
      toast.error("Failed to record advance", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record Advance (Kharchi)</DialogTitle>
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
              <Label>Date</Label>
              <Input required type="date" value={form.date} onChange={(e) => update("date", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Amount (₹)</Label>
              <Input required type="number" min="1" value={form.amount} onChange={(e) => update("amount", e.target.value)} placeholder="e.g. 5000" />
            </div>

            <div className="space-y-2">
              <Label>Recovery Method</Label>
              <Select value={form.recovery_method} onValueChange={(v) => update("recovery_method", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="installment">Installments</SelectItem>
                  <SelectItem value="lump_sum">Lump Sum</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.recovery_method === "installment" && (
              <div className="space-y-2">
                <Label>No. of Installments</Label>
                <Input
                  type="number"
                  min="1"
                  max="24"
                  value={form.recovery_installments}
                  onChange={(e) => update("recovery_installments", e.target.value)}
                />
              </div>
            )}

            <div className="col-span-2 space-y-2">
              <Label>Reason (optional)</Label>
              <Textarea
                value={form.reason}
                onChange={(e) => update("reason", e.target.value)}
                placeholder="Medical emergency, personal need, etc."
                rows={2}
              />
            </div>

            {form.recovery_method === "installment" && form.amount && form.recovery_installments && (
              <div className="col-span-2 rounded-md bg-muted p-3 text-sm">
                <span className="text-muted-foreground">Monthly recovery: </span>
                <span className="font-semibold">
                  ₹{(parseFloat(form.amount || "0") / parseInt(form.recovery_installments || "1")).toFixed(2)}/month
                </span>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Saving…" : "Record Advance"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

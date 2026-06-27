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
import type { PaginatedResponse, Guard, Site } from "@/types"

interface AttendanceFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

const defaultForm = {
  guard_id: "",
  site_id: "",
  date: new Date().toISOString().split("T")[0],
  shift: "day",
  status: "present",
  ot_hours: "0",
  remarks: "",
}

export function AttendanceFormDialog({ open, onOpenChange, onSuccess }: AttendanceFormDialogProps) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(defaultForm)

  const { data: guards } = useQuery({
    queryKey: ["guards-list"],
    queryFn: () => api.get<PaginatedResponse<Guard>>("/guards/?page=1&page_size=100"),
  })

  const { data: sites } = useQuery({
    queryKey: ["sites-list"],
    queryFn: () => api.get<PaginatedResponse<Site>>("/sites/?page=1&page_size=100"),
  })

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.guard_id || !form.site_id) {
      toast.error("Please select a guard and site")
      return
    }
    setLoading(true)
    try {
      await api.post("/attendance/", {
        guard_id: form.guard_id,
        site_id: form.site_id,
        date: form.date,
        shift: form.shift,
        status: form.status,
        ot_hours: parseFloat(form.ot_hours || "0"),
        remarks: form.remarks || undefined,
      })
      toast.success("Attendance marked successfully")
      onSuccess()
      onOpenChange(false)
      setForm(defaultForm)
    } catch (err) {
      toast.error("Failed to mark attendance", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Mark Attendance Manually</DialogTitle>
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

            <div className="col-span-2 space-y-2">
              <Label>Site</Label>
              <Select value={form.site_id} onValueChange={(v) => update("site_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select site" /></SelectTrigger>
                <SelectContent>
                  {sites?.items.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Date</Label>
              <Input required type="date" value={form.date} onChange={(e) => update("date", e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Shift</Label>
              <Select value={form.shift} onValueChange={(v) => update("shift", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="day">Day</SelectItem>
                  <SelectItem value="night">Night</SelectItem>
                  <SelectItem value="rotating">Rotating</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => update("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="present">Present</SelectItem>
                  <SelectItem value="absent">Absent</SelectItem>
                  <SelectItem value="half_day">Half Day</SelectItem>
                  <SelectItem value="weekly_off">Weekly Off</SelectItem>
                  <SelectItem value="holiday">Holiday</SelectItem>
                  <SelectItem value="overtime">Overtime</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>OT Hours</Label>
              <Input type="number" min="0" step="0.5" value={form.ot_hours} onChange={(e) => update("ot_hours", e.target.value)} />
            </div>

            <div className="col-span-2 space-y-2">
              <Label>Remarks (optional)</Label>
              <Input value={form.remarks} onChange={(e) => update("remarks", e.target.value)} placeholder="Leave blank if none" />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Saving…" : "Mark Attendance"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

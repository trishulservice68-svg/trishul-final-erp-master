"use client"

import { useState, useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, downloadExcel } from "@/lib/api"
import { toast } from "sonner"
import type { Guard, WeeklyAttendance, PaginatedResponse } from "@/types"
import { CalendarCheck, Save, FileDown, RefreshCw } from "lucide-react"
import { cn } from "@/lib/utils"

interface Row {
  guard_id: string
  employee_code: string
  full_name: string
  present_days: string
  absent_days: string
  ot_hours: string
  remarks: string
}

// Week block day ranges within a month (days 1-7, 8-14, 15-21, 22-28, 29-end)
const WEEK_DAYS: { num: number; label: string }[] = [
  { num: 1, label: "1-7" },
  { num: 2, label: "8-14" },
  { num: 3, label: "15-21" },
  { num: 4, label: "22-28" },
  { num: 5, label: "29-end" },
]

export default function WeeklyAttendancePage() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7)) // YYYY-MM
  const [week, setWeek] = useState(1)
  const [workingDays, setWorkingDays] = useState("6")
  const [rows, setRows] = useState<Row[]>([])
  const [saving, setSaving] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const queryClient = useQueryClient()

  const { data: guards, isLoading: guardsLoading, isError: guardsError } = useQuery({
    queryKey: ["guards-active-list"],
    queryFn: () => api.get<PaginatedResponse<Guard>>("/guards/?page=1&page_size=100&status=active"),
    retry: 1,
  })

  const { data: weekly, isLoading } = useQuery({
    queryKey: ["weekly-attendance", month, week],
    queryFn: () => api.get<{ items: WeeklyAttendance[] }>(`/attendance/weekly?month=${month}&week=${week}`),
    retry: 1,
  })

  // Merge active guards with existing weekly records for the selected month+week
  useEffect(() => {
    if (!guards) return
    const byGuard = new Map((weekly?.items ?? []).map((w) => [w.guard_id, w]))
    const firstWithDays = (weekly?.items ?? []).find((w) => w.total_working_days)
    if (firstWithDays) setWorkingDays(String(firstWithDays.total_working_days))

    setRows(
      guards.items.map((g) => {
        const rec = byGuard.get(g.id)
        return {
          guard_id: g.id,
          employee_code: g.employee_code,
          full_name: g.full_name,
          present_days: rec ? String(rec.present_days) : "",
          absent_days: rec ? String(rec.absent_days) : "",
          ot_hours: rec && rec.ot_hours ? String(rec.ot_hours) : "",
          remarks: rec?.remarks ?? "",
        }
      })
    )
  }, [guards, weekly])

  const setRow = (guardId: string, field: keyof Row, value: string) =>
    setRows((rs) => rs.map((r) => (r.guard_id === guardId ? { ...r, [field]: value } : r)))

  // When present changes, auto-fill absent = workingDays - present (still manually overridable)
  const onPresentChange = (guardId: string, value: string) => {
    setRows((rs) =>
      rs.map((r) => {
        if (r.guard_id !== guardId) return r
        const wd = parseFloat(workingDays || "0") || 0
        const present = parseFloat(value || "0") || 0
        const absent = wd > 0 && value !== "" ? Math.max(wd - present, 0) : parseFloat(r.absent_days || "0") || 0
        return { ...r, present_days: value, absent_days: value === "" ? r.absent_days : String(absent) }
      })
    )
  }

  const handleSaveWeek = async () => {
    const entries = rows
      .filter((r) => r.present_days !== "" || r.absent_days !== "" || r.ot_hours !== "" || r.remarks !== "")
      .map((r) => ({
        guard_id: r.guard_id,
        total_working_days: parseFloat(workingDays || "0") || 0,
        present_days: parseFloat(r.present_days || "0") || 0,
        absent_days: parseFloat(r.absent_days || "0") || 0,
        ot_hours: parseFloat(r.ot_hours || "0") || 0,
        remarks: r.remarks || undefined,
      }))

    if (entries.length === 0) {
      toast.error("Enter attendance for at least one guard")
      return
    }

    setSaving(true)
    try {
      const res = await api.post<{ count: number; monthly_synced: number }>("/attendance/weekly", {
        month,
        week_number: week,
        entries,
      })
      toast.success(`${res.count} weekly record(s) saved`, {
        description: `Monthly attendance auto-updated for ${res.monthly_synced} guard(s)`,
      })
      queryClient.invalidateQueries({ queryKey: ["weekly-attendance"] })
      queryClient.invalidateQueries({ queryKey: ["monthly-attendance"] })
    } catch (err) {
      toast.error("Failed to save week", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setSaving(false)
    }
  }

  const handleSyncMonth = async () => {
    setSyncing(true)
    try {
      const res = await api.post<{ synced: number }>(`/attendance/weekly/sync?month=${month}`)
      toast.success(`Monthly attendance synced for ${res.synced} guard(s)`)
      queryClient.invalidateQueries({ queryKey: ["monthly-attendance"] })
    } catch (err) {
      toast.error("Sync failed", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setSyncing(false)
    }
  }

  const handleExport = async () => {
    try {
      await downloadExcel("/exports/download/attendance", "attendance")
      toast.success("Attendance exported to Excel")
    } catch (err) {
      toast.error("Export failed", { description: err instanceof Error ? err.message : undefined })
    }
  }

  return (
    <div>
      <Topbar
        title="Guard Attendance — Weekly"
        description="Record attendance per guard per week. Totals roll up into monthly attendance automatically."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <FileDown className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={handleSyncMonth} disabled={syncing}>
              <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} /> Sync Month
            </Button>
            <Button onClick={handleSaveWeek} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save Week"}
            </Button>
          </>
        }
      />

      <div className="space-y-4 p-6">
        {/* Month + Week controls */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Month</Label>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Week</Label>
            <div className="flex items-center gap-1">
              {WEEK_DAYS.map((w) => (
                <Button
                  key={w.num}
                  variant={week === w.num ? "default" : "outline"}
                  size="sm"
                  onClick={() => setWeek(w.num)}
                  title={`Days ${w.label} of the month`}
                >
                  W{w.num}
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Total Working Days (this week)</Label>
            <Input
              type="number"
              min="0"
              max="7"
              step="0.5"
              value={workingDays}
              onChange={(e) => setWorkingDays(e.target.value)}
              className="w-40"
            />
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Week {week} covers days {WEEK_DAYS.find((w) => w.num === week)?.label} of {month}. Saving a week automatically updates the monthly attendance totals.
        </p>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee Code</TableHead>
                <TableHead>Guard Name</TableHead>
                <TableHead className="w-28 text-right">Present Days</TableHead>
                <TableHead className="w-28 text-right">Absent Days</TableHead>
                <TableHead className="w-24 text-right">OT Hours</TableHead>
                <TableHead>Remark</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {guardsError ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-red-500">
                    Failed to load guards.
                  </TableCell>
                </TableRow>
              ) : guardsLoading || isLoading || !guards ? (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                    <CalendarCheck className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No active guards found.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.guard_id}>
                    <TableCell className="font-mono text-xs">{r.employee_code}</TableCell>
                    <TableCell className="font-medium">{r.full_name}</TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        step="0.5"
                        value={r.present_days}
                        onChange={(e) => onPresentChange(r.guard_id, e.target.value)}
                        className="h-8 text-right"
                        placeholder="0"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        step="0.5"
                        value={r.absent_days}
                        onChange={(e) => setRow(r.guard_id, "absent_days", e.target.value)}
                        className="h-8 text-right"
                        placeholder="0"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        step="0.5"
                        value={r.ot_hours}
                        onChange={(e) => setRow(r.guard_id, "ot_hours", e.target.value)}
                        className="h-8 text-right"
                        placeholder="0"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        value={r.remarks}
                        onChange={(e) => setRow(r.guard_id, "remarks", e.target.value)}
                        className="h-8"
                        placeholder="—"
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>

        <p className="text-xs text-muted-foreground">
          Enter present days per guard for the selected week — absent days auto-fill and can be adjusted.
          Click <strong>Save Week</strong> to store the week; monthly totals update automatically.
          You can still edit the monthly module directly at any time.
        </p>
      </div>
    </div>
  )
}

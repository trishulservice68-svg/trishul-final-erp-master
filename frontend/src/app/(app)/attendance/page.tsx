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
import type { Guard, MonthlyAttendance, PaginatedResponse } from "@/types"
import { CalendarCheck, Save, FileDown } from "lucide-react"

interface Row {
  guard_id: string
  employee_code: string
  full_name: string
  present_days: string
  absent_days: string
  ot_hours: string
  remarks: string
}

export default function AttendancePage() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7)) // YYYY-MM
  const [workingDays, setWorkingDays] = useState("26")
  const [rows, setRows] = useState<Row[]>([])
  const [saving, setSaving] = useState(false)
  const queryClient = useQueryClient()

  const { data: guards, isLoading: guardsLoading, isError: guardsError, error: guardsErrorObj } = useQuery({
    queryKey: ["guards-active-list"],
    queryFn: () => api.get<PaginatedResponse<Guard>>("/guards/?page=1&page_size=100&status=active"),
    retry: 1,
  })

  const { data: monthly, isLoading, isError: monthlyError, error: monthlyErrorObj } = useQuery({
    queryKey: ["monthly-attendance", month],
    queryFn: () => api.get<{ items: MonthlyAttendance[] }>(`/attendance/monthly?month=${month}`),
    retry: 1,
  })

  // Merge active guards with existing monthly records for the selected month
  useEffect(() => {
    if (!guards) return
    const byGuard = new Map((monthly?.items ?? []).map((m) => [m.guard_id, m]))
    // If any record carries a working-days value, reflect it in the shared input
    const firstWithDays = (monthly?.items ?? []).find((m) => m.total_working_days)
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
  }, [guards, monthly])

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

  const handleSaveAll = async () => {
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
      const res = await api.post<{ count: number }>("/attendance/monthly", { month, entries })
      toast.success(`${res.count} monthly record(s) saved`)
      queryClient.invalidateQueries({ queryKey: ["monthly-attendance"] })
    } catch (err) {
      toast.error("Failed to save attendance", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setSaving(false)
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
        title="Attendance"
        description="Monthly attendance summary per guard"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <FileDown className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button onClick={handleSaveAll} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save All"}
            </Button>
          </>
        }
      />

      <div className="space-y-4 p-6">
        <div className="flex items-end gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Month</Label>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Total Working Days</Label>
            <Input
              type="number"
              min="1"
              max="31"
              step="0.5"
              value={workingDays}
              onChange={(e) => setWorkingDays(e.target.value)}
              className="w-40"
            />
          </div>
        </div>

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
              {guardsError || monthlyError ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-red-500">
                    Failed to load attendance data: {(guardsErrorObj ?? monthlyErrorObj) instanceof Error ? (guardsErrorObj ?? monthlyErrorObj as Error).message : "Unknown error"}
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
          Enter present days per guard — absent days auto-fill from the total working days and can be adjusted.
          Click <strong>Save All</strong> to store the month. Re-saving updates existing records.
        </p>
      </div>
    </div>
  )
}
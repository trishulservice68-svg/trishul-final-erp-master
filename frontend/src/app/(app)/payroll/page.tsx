"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { formatCurrency } from "@/lib/utils"
import { toast } from "sonner"
import type { Payslip } from "@/types"
import { Banknote, Play, CheckCircle, PauseCircle, RotateCcw } from "lucide-react"

const STATUS_STYLES: Record<string, "secondary" | "success" | "warning"> = {
  pending: "secondary",
  paid: "success",
  hold: "warning",
}

export default function PayrollPage() {
  const [generating, setGenerating] = useState(false)
  const queryClient = useQueryClient()

  // Default to previous month — current month blocked
  const now = new Date()
  const prevMonthStr = `${now.getFullYear()}-${String(now.getMonth()).padStart(2, "0")}`
  const [month, setMonth] = useState(prevMonthStr)
  const maxMonth = prevMonthStr

  // Fetch payslips for selected month
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["payslips", month],
    queryFn: () => {
      if (!month) return { items: [] }
      return api.get<{ items: Payslip[] }>(`/payroll/payslips?month=${month}`)
    },
    enabled: !!month,
  })

  const payslips = data?.items ?? []

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      const result = await api.post<{ total_guards: number }>(
        `/payroll/generate?payroll_month=${month}`
      )
      toast.success(`Payslips generated for ${result.total_guards} guards`)
      refetch()
    } catch (err) {
      toast.error("Failed to generate payslips", {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setGenerating(false)
    }
  }

  const handleStatusChange = async (payslip: Payslip, newStatus: string) => {
    try {
      await api.put(`/payroll/payslips/${payslip.id}/status?status=${newStatus}`)
      toast.success(`${payslip.guards?.full_name ?? "Guard"}: ${newStatus}`)
      refetch()
    } catch (err) {
      toast.error("Failed to update status", {
        description: err instanceof Error ? err.message : undefined,
      })
    }
  }

  return (
    <div>
      <Topbar
        title="Payslips"
        description="Individual guard payslips — generated from attendance"
      />

      <div className="space-y-4 p-6">
        {/* Controls */}
        <Card className="p-5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Select Month
              </label>
              <input
                type="month"
                value={month}
                max={maxMonth}
                onChange={(e) => setMonth(e.target.value)}
                className="flex h-9 rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <Button onClick={handleGenerate} disabled={generating}>
              <Play className="h-4 w-4" />
              {generating ? "Generating…" : "Generate Payslips"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Scans all guards with attendance for {month}. Regenerates if already exists.
            </p>
          </div>
        </Card>

        {/* Payslips Table — one row per guard */}
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guard Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead className="text-right">Present</TableHead>
                <TableHead className="text-right">Absent</TableHead>
                <TableHead className="text-right">Gross (Basic - Absent)</TableHead>
                <TableHead className="text-right">Kharchi Ded.</TableHead>
                <TableHead className="text-right">Net Payable</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                    Loading…
                  </TableCell>
                </TableRow>
              ) : payslips.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                    <Banknote className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No payslips for {month}. Click "Generate Payslips" above.
                  </TableCell>
                </TableRow>
              ) : (
                payslips.map((ps) => (
                  <TableRow key={ps.id}>
                    <TableCell className="font-medium">
                      {ps.guards?.full_name ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {ps.guards?.employee_code ?? "—"}
                    </TableCell>
                    <TableCell className="tabular text-right">{ps.days_present}</TableCell>
                    <TableCell className="tabular text-right">{ps.days_absent}</TableCell>
                    <TableCell className="tabular text-right">{formatCurrency(ps.gross_pay)}</TableCell>
                    <TableCell className="tabular text-right text-destructive">
                      {formatCurrency(ps.advance_deduction)}
                    </TableCell>
                    <TableCell className="tabular text-right font-semibold">
                      {formatCurrency(ps.net_pay)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_STYLES[ps.status] ?? "secondary"} className="capitalize">
                        {ps.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {ps.status !== "paid" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-green-600 hover:text-green-700"
                            onClick={() => handleStatusChange(ps, "paid")}
                            title="Mark Paid"
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {ps.status !== "hold" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-amber-600 hover:text-amber-700"
                            onClick={() => handleStatusChange(ps, "hold")}
                            title="Put on Hold"
                          >
                            <PauseCircle className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {ps.status === "hold" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleStatusChange(ps, "pending")}
                            title="Reset to Pending"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  )
}

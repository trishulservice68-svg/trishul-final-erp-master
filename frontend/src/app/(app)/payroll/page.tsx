"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { useCompanyFilter } from "@/hooks/use-company-filter"
import { api } from "@/lib/api"
import { formatCurrency, formatDate } from "@/lib/utils"
import type { PayrollRun, PaginatedResponse } from "@/types"
import { Banknote, Play } from "lucide-react"
import { toast } from "sonner"

export default function PayrollPage() {
  const { companyId, companies } = useCompanyFilter()
  const [generating, setGenerating] = useState(false)
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7))
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["payroll-runs", companyId],
    queryFn: () =>
      api.get<{ items: PayrollRun[]; total: number }>(
        `/payroll/runs${companyId ? `?company_id=${companyId}` : ""}`
      ),
  })

  const handleGenerate = async () => {
    if (!companyId) {
      toast.error("Please select a specific company to generate payroll for")
      return
    }
    setGenerating(true)
    try {
      const result = await api.post<{ total_guards: number; total_net: number }>(
        `/payroll/generate?payroll_month=${month}&company_id=${companyId}`
      )
      toast.success(`Payroll generated for ${result.total_guards} guards`, {
        description: `Total net payable: ${formatCurrency(result.total_net)}`,
      })
      queryClient.invalidateQueries({ queryKey: ["payroll-runs"] })
    } catch (err) {
      toast.error("Failed to generate payroll", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div>
      <Topbar title="Payroll" description="Monthly salary processing from attendance, advances & deductions" />

      <div className="space-y-4 p-6">
        <Card className="p-5">
          <div className="flex items-end gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Payroll Month</label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="flex h-9 rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <Button onClick={handleGenerate} disabled={generating || !companyId}>
              <Play className="h-4 w-4" />
              {generating ? "Generating…" : "Generate Payroll"}
            </Button>
            {!companyId && (
              <p className="text-xs text-muted-foreground">Select a company from the top bar to generate payroll</p>
            )}
          </div>
        </Card>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead>Company</TableHead>
                <TableHead className="text-right">Guards</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="text-right">Deductions</TableHead>
                <TableHead className="text-right">Net Payable</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
              ) : data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    <Banknote className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No payroll runs yet. Generate one above.
                  </TableCell>
                </TableRow>
              ) : (
                data?.items.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell className="font-medium">{formatDate(run.payroll_month)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{run.companies?.name}</TableCell>
                    <TableCell className="tabular text-right">{run.total_guards}</TableCell>
                    <TableCell className="tabular text-right">{formatCurrency(run.total_gross)}</TableCell>
                    <TableCell className="tabular text-right text-destructive">{formatCurrency(run.total_deductions)}</TableCell>
                    <TableCell className="tabular text-right font-semibold">{formatCurrency(run.total_net)}</TableCell>
                    <TableCell><Badge variant="secondary" className="capitalize">{run.status}</Badge></TableCell>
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

"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { TableToolbar, TablePagination } from "@/components/modules/table-toolbar"
import { AdvanceFormDialog } from "@/components/modules/advances/advance-form-dialog"
import { api, downloadExcel } from "@/lib/api"
import { formatCurrency, formatDate } from "@/lib/utils"
import { toast } from "sonner"
import type { Advance, PaginatedResponse } from "@/types"
import { Plus, Wallet, FileDown } from "lucide-react"

export default function AdvancesPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["advances", page],
    queryFn: () => api.get<PaginatedResponse<Advance>>(`/advances/?page=${page}&page_size=20`),
  })

  const refetch = () => queryClient.invalidateQueries({ queryKey: ["advances"] })

  const filtered = data?.items.filter((a) =>
    a.guards?.full_name.toLowerCase().includes(search.toLowerCase())
  )

  const handleExport = async () => {
    try {
      await downloadExcel("/exports/download/advances", "advances")
      toast.success("Advances exported to Excel")
    } catch (err) {
      toast.error("Export failed", { description: err instanceof Error ? err.message : undefined })
    }
  }

  return (
    <div>
      <Topbar
        title="Advances (Kharchi)"
        description="Salary advances with automatic payroll recovery"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <FileDown className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" /> Record Advance
            </Button>
          </>
        }
      />

      <AdvanceFormDialog open={formOpen} onOpenChange={setFormOpen} onSuccess={refetch} />

      <div className="space-y-4 p-6">
        <TableToolbar search={search} onSearchChange={setSearch} placeholder="Search by guard name…" />

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guard</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Recovery</TableHead>
                <TableHead className="text-right">Recovered</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    <Wallet className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No advances recorded.
                  </TableCell>
                </TableRow>
              ) : (
                filtered?.map((adv) => (
                  <TableRow key={adv.id}>
                    <TableCell className="font-medium">{adv.guards?.full_name}</TableCell>
                    <TableCell>{formatDate(adv.date)}</TableCell>
                    <TableCell className="tabular text-right">{formatCurrency(adv.amount)}</TableCell>
                    <TableCell className="text-sm capitalize">
                      {adv.recovery_method === "installment" ? `${adv.recovery_installments} installments` : "Lump sum"}
                    </TableCell>
                    <TableCell className="tabular text-right text-success">{formatCurrency(adv.total_recovered)}</TableCell>
                    <TableCell className="tabular text-right font-semibold">{formatCurrency(adv.balance_outstanding)}</TableCell>
                    <TableCell>
                      <Badge variant={adv.is_fully_recovered ? "success" : "warning"}>
                        {adv.is_fully_recovered ? "Recovered" : "Pending"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {data && (
            <div className="px-4">
              <TablePagination page={page} totalPages={Math.ceil(data.total / 20)} total={data.total} pageSize={20} onPageChange={setPage} />
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

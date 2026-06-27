"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { TableToolbar, TablePagination } from "@/components/modules/table-toolbar"
import { ExpenseFormDialog } from "@/components/modules/expenses/expense-form-dialog"
import { useCompanyFilter } from "@/hooks/use-company-filter"
import { api } from "@/lib/api"
import { formatCurrency, formatDate } from "@/lib/utils"
import type { Expense, PaginatedResponse } from "@/types"
import { Plus, Receipt } from "lucide-react"

export default function ExpensesPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const { companyId } = useCompanyFilter()
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["expenses", page, companyId],
    queryFn: () =>
      api.get<PaginatedResponse<Expense>>(
        `/expenses/?page=${page}&page_size=20${companyId ? `&company_id=${companyId}` : ""}`
      ),
  })

  const refetch = () => queryClient.invalidateQueries({ queryKey: ["expenses"] })

  const filtered = data?.items.filter((e) =>
    (e.description ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (e.vendor_name ?? "").toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div>
      <Topbar
        title="Expenses"
        description="Fuel, office, uniform purchase, recruitment & misc."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" />Add Expense
          </Button>
        }
      />

      <ExpenseFormDialog open={formOpen} onOpenChange={setFormOpen} onSuccess={refetch} />

      <div className="space-y-4 p-6">
        <TableToolbar search={search} onSearchChange={setSearch} placeholder="Search by vendor or description…" />

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                    <Receipt className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No expenses recorded.
                  </TableCell>
                </TableRow>
              ) : (
                filtered?.map((exp) => (
                  <TableRow key={exp.id}>
                    <TableCell>{formatDate(exp.date)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{exp.companies?.name}</TableCell>
                    <TableCell><Badge variant="secondary" className="capitalize">{exp.category.replace("_", " ")}</Badge></TableCell>
                    <TableCell className="text-sm">{exp.vendor_name ?? "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{exp.description ?? "—"}</TableCell>
                    <TableCell className="tabular text-right font-semibold">{formatCurrency(exp.amount)}</TableCell>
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

"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TableToolbar, TablePagination } from "@/components/modules/table-toolbar"
import { StatusBadge } from "@/components/modules/status-badge"
import { InvoiceFormDialog } from "@/components/modules/invoices/invoice-form-dialog"
import { useCompanyFilter } from "@/hooks/use-company-filter"
import { api } from "@/lib/api"
import { formatCurrency, formatDate } from "@/lib/utils"
import type { Invoice, PaginatedResponse } from "@/types"
import { Plus, FileText } from "lucide-react"

export default function InvoicesPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const { companyId } = useCompanyFilter()
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["invoices", page, companyId],
    queryFn: () =>
      api.get<PaginatedResponse<Invoice>>(
        `/invoices/?page=${page}&page_size=20${companyId ? `&company_id=${companyId}` : ""}`
      ),
  })

  const refetch = () => queryClient.invalidateQueries({ queryKey: ["invoices"] })

  const filtered = data?.items.filter(
    (i) =>
      i.invoice_number.toLowerCase().includes(search.toLowerCase()) ||
      i.clients?.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div>
      <Topbar
        title="Invoices"
        description="Monthly client billing"
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" />Generate Invoice
          </Button>
        }
      />

      <InvoiceFormDialog open={formOpen} onOpenChange={setFormOpen} onSuccess={refetch} />

      <div className="space-y-4 p-6">
        <TableToolbar search={search} onSearchChange={setSearch} placeholder="Search invoice number or client…" />

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Billing Month</TableHead>
                <TableHead className="text-right">Guards</TableHead>
                <TableHead className="text-right">GST</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                    <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No invoices found.
                  </TableCell>
                </TableRow>
              ) : (
                filtered?.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-mono text-xs">
                      <Link href={`/invoices/${inv.id}`} className="hover:text-accent hover:underline">
                        {inv.invoice_number}
                      </Link>
                    </TableCell>
                    <TableCell className="font-medium">{inv.clients?.name}</TableCell>
                    <TableCell>{formatDate(inv.billing_month)}</TableCell>
                    <TableCell className="tabular text-right">{inv.num_guards}</TableCell>
                    <TableCell className="tabular text-right">{inv.gst_applicable ? formatCurrency(inv.gst_amount) : "—"}</TableCell>
                    <TableCell className="tabular text-right font-semibold">{formatCurrency(inv.total_amount)}</TableCell>
                    <TableCell className="text-sm">{formatDate(inv.due_date)}</TableCell>
                    <TableCell><StatusBadge status={inv.status} /></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/invoices/${inv.id}`}>View</Link>
                      </Button>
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

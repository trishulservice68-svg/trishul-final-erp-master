"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { TableToolbar, TablePagination } from "@/components/modules/table-toolbar"
import { UniformFormDialog } from "@/components/modules/uniforms/uniform-form-dialog"
import { api } from "@/lib/api"
import { formatCurrency, formatDate } from "@/lib/utils"
import type { UniformIssuance, PaginatedResponse } from "@/types"
import { Plus, Shirt } from "lucide-react"

export default function UniformsPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["uniforms", page],
    queryFn: () => api.get<PaginatedResponse<UniformIssuance>>(`/uniforms/?page=${page}&page_size=20`),
  })

  const refetch = () => queryClient.invalidateQueries({ queryKey: ["uniforms"] })

  const filtered = data?.items.filter((u) =>
    u.guards?.full_name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div>
      <Topbar
        title="Uniform Management"
        description="Issued items with automatic payroll deduction"
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" />Issue Item
          </Button>
        }
      />

      <UniformFormDialog open={formOpen} onOpenChange={setFormOpen} onSuccess={refetch} />

      <div className="space-y-4 p-6">
        <TableToolbar search={search} onSearchChange={setSearch} placeholder="Search by guard name…" />

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guard</TableHead>
                <TableHead>Item</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Total Cost</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead className="text-right">Deducted</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    <Shirt className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No uniform items issued yet.
                  </TableCell>
                </TableRow>
              ) : (
                filtered?.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.guards?.full_name}</TableCell>
                    <TableCell><Badge variant="secondary" className="capitalize">{u.item.replace("_", " ")}</Badge></TableCell>
                    <TableCell className="tabular text-right">{u.quantity}</TableCell>
                    <TableCell className="tabular text-right">{formatCurrency(u.total_cost)}</TableCell>
                    <TableCell>{formatDate(u.issue_date)}</TableCell>
                    <TableCell className="tabular text-right text-success">{formatCurrency(u.total_deducted)}</TableCell>
                    <TableCell className="tabular text-right font-semibold">{formatCurrency(u.balance_deduction)}</TableCell>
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

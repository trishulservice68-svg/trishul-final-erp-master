"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TableToolbar, TablePagination } from "@/components/modules/table-toolbar"
import { StatusBadge } from "@/components/modules/status-badge"
import { api } from "@/lib/api"
import { formatCurrency, formatDate } from "@/lib/utils"
import type { Guard, PaginatedResponse } from "@/types"
import { Plus, ShieldCheck } from "lucide-react"
import { useDebounce } from "@/hooks/use-debounce"
import { GuardFormDialog } from "@/components/modules/guards/guard-form-dialog"

export default function GuardsPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const debouncedSearch = useDebounce(search, 350)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["guards", page, debouncedSearch],
    queryFn: () =>
      api.get<PaginatedResponse<Guard> & { total_pages: number }>(
        `/guards/?page=${page}&page_size=20${debouncedSearch ? `&search=${encodeURIComponent(debouncedSearch)}` : ""}`
      ),
  })

  return (
    <div>
      <Topbar
        title="Guards"
        description="Manage your security guard workforce"
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Guard
          </Button>
        }
      />

      <div className="space-y-4 p-6">
        <TableToolbar search={search} onSearchChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search by name, code, or mobile…" />

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead>Joining Date</TableHead>
                <TableHead className="text-right">Basic Salary</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    Loading guards…
                  </TableCell>
                </TableRow>
              ) : data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No guards found. Add your first guard to get started.
                  </TableCell>
                </TableRow>
              ) : (
                data?.items.map((guard) => (
                  <TableRow key={guard.id}>
                    <TableCell className="font-mono text-xs">{guard.employee_code}</TableCell>
                    <TableCell>
                      <Link href={`/guards/${guard.id}`} className="font-medium text-foreground hover:text-accent">
                        {guard.full_name}
                      </Link>
                    </TableCell>
                    <TableCell className="tabular">{guard.mobile}</TableCell>
                    <TableCell>{formatDate(guard.joining_date)}</TableCell>
                    <TableCell className="tabular text-right">{formatCurrency(guard.basic_salary)}</TableCell>
                    <TableCell><StatusBadge status={guard.status} /></TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/guards/${guard.id}`}>View</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {data && (
            <div className="px-4">
              <TablePagination
                page={page}
                totalPages={data.total_pages}
                total={data.total}
                pageSize={20}
                onPageChange={setPage}
              />
            </div>
          )}
        </Card>
      </div>

      <GuardFormDialog open={formOpen} onOpenChange={setFormOpen} onSuccess={() => refetch()} />
    </div>
  )
}

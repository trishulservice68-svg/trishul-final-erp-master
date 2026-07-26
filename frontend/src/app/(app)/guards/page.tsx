"use client"

import { useState } from "react"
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
import { api, downloadExcel } from "@/lib/api"
import { formatCurrency, formatDate } from "@/lib/utils"
import { toast } from "sonner"
import type { Guard, PaginatedResponse } from "@/types"
import { Plus, ShieldCheck, Pencil, Trash2, FileDown } from "lucide-react"
import { useDebounce } from "@/hooks/use-debounce"
import { GuardFormDialog } from "@/components/modules/guards/guard-form-dialog"

export default function GuardsPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const [editGuard, setEditGuard] = useState<Guard | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const debouncedSearch = useDebounce(search, 350)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["guards", page, debouncedSearch],
    queryFn: () =>
      api.get<PaginatedResponse<Guard> & { total_pages: number }>(
        `/guards/?page=${page}&page_size=20${debouncedSearch ? `&search=${encodeURIComponent(debouncedSearch)}` : ""}`
      ),
  })

  const openCreate = () => {
    setEditGuard(null)
    setFormOpen(true)
  }

  const openEdit = (guard: Guard) => {
    setEditGuard(guard)
    setFormOpen(true)
  }

  const handleDelete = async (guard: Guard) => {
    if (!window.confirm(`Delete guard "${guard.full_name}"? This cannot be undone.`)) return
    setDeletingId(guard.id)
    try {
      await api.delete(`/guards/${guard.id}`)
      toast.success("Guard deleted")
      refetch()
    } catch (err) {
      toast.error("Failed to delete guard", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setDeletingId(null)
    }
  }

  const handleExport = async () => {
    try {
      await downloadExcel("/exports/download/guards", "guards")
      toast.success("Guards exported to Excel")
    } catch (err) {
      toast.error("Export failed", { description: err instanceof Error ? err.message : undefined })
    }
  }

  return (
    <div>
      <Topbar
        title="Guards"
        description="Manage your security guard workforce"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <FileDown className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Guard
            </Button>
          </>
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
                <TableHead className="text-right">Actions</TableHead>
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
                      <button
                        type="button"
                        onClick={() => openEdit(guard)}
                        className="font-medium text-foreground hover:text-accent"
                      >
                        {guard.full_name}
                      </button>
                    </TableCell>
                    <TableCell className="tabular">{guard.mobile}</TableCell>
                    <TableCell>{formatDate(guard.joining_date)}</TableCell>
                    <TableCell className="tabular text-right">{formatCurrency(guard.basic_salary)}</TableCell>
                    <TableCell><StatusBadge status={guard.status} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(guard)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(guard)}
                          disabled={deletingId === guard.id}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> {deletingId === guard.id ? "…" : "Delete"}
                        </Button>
                      </div>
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

      <GuardFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSuccess={() => refetch()}
        guard={editGuard ?? undefined}
      />
    </div>
  )
}

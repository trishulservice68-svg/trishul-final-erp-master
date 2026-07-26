"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TableToolbar, TablePagination } from "@/components/modules/table-toolbar"
import { StatusBadge } from "@/components/modules/status-badge"
import { useCompanyFilter } from "@/hooks/use-company-filter"
import { useDebounce } from "@/hooks/use-debounce"
import { api, downloadExcel } from "@/lib/api"
import { formatDate } from "@/lib/utils"
import { toast } from "sonner"
import type { Client, PaginatedResponse } from "@/types"
import { Plus, Users2, Pencil, Trash2, FileDown } from "lucide-react"
import { ClientFormDialog } from "@/components/modules/clients/client-form-dialog"

export default function ClientsPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const [editClient, setEditClient] = useState<Client | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const { companyId } = useCompanyFilter()
  const debouncedSearch = useDebounce(search, 350)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["clients", page, debouncedSearch, companyId],
    queryFn: () =>
      api.get<PaginatedResponse<Client>>(
        `/clients/?page=${page}&page_size=20${debouncedSearch ? `&search=${encodeURIComponent(debouncedSearch)}` : ""}${companyId ? `&company_id=${companyId}` : ""}`
      ),
  })

  const openCreate = () => {
    setEditClient(null)
    setFormOpen(true)
  }

  const openEdit = (client: Client) => {
    setEditClient(client)
    setFormOpen(true)
  }

  const handleDelete = async (client: Client) => {
    if (!window.confirm(`Delete client "${client.name}"? This cannot be undone.`)) return
    setDeletingId(client.id)
    try {
      await api.delete(`/clients/${client.id}`)
      toast.success("Client deleted")
      refetch()
    } catch (err) {
      toast.error("Failed to delete client", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setDeletingId(null)
    }
  }

  const handleExport = async () => {
    try {
      await downloadExcel("/exports/download/clients", "clients")
      toast.success("Clients exported to Excel")
    } catch (err) {
      toast.error("Export failed", { description: err instanceof Error ? err.message : undefined })
    }
  }

  return (
    <div>
      <Topbar
        title="Clients"
        description="~60 active clients across all entities"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <FileDown className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Client
            </Button>
          </>
        }
      />

      <div className="space-y-4 p-6">
        <TableToolbar search={search} onSearchChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search clients…" />

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Contact Person</TableHead>
                <TableHead>Billing Cycle</TableHead>
                <TableHead>Contract End</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">Loading clients…</TableCell></TableRow>
              ) : data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                    <Users2 className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No clients found.
                  </TableCell>
                </TableRow>
              ) : (
                data?.items.map((client) => (
                  <TableRow key={client.id}>
                    <TableCell className="font-mono text-xs">{client.client_code}</TableCell>
                    <TableCell>
                      <Link href={`/clients/${client.id}`} className="font-medium text-foreground hover:text-accent">
                        {client.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{client.companies?.name ?? "—"}</TableCell>
                    <TableCell className="text-sm">{client.contact_person ?? "—"}</TableCell>
                    <TableCell className="text-sm capitalize">{client.billing_cycle}</TableCell>
                    <TableCell className="text-sm">{formatDate(client.contract_end_date)}</TableCell>
                    <TableCell><StatusBadge status={client.status} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(client)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(client)}
                          disabled={deletingId === client.id}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> {deletingId === client.id ? "…" : "Delete"}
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
              <TablePagination page={page} totalPages={Math.ceil(data.total / 20)} total={data.total} pageSize={20} onPageChange={setPage} />
            </div>
          )}
        </Card>
      </div>

      <ClientFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSuccess={() => refetch()}
        client={editClient ?? undefined}
      />
    </div>
  )
}

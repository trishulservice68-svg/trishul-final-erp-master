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
import { useDebounce } from "@/hooks/use-debounce"
import { api } from "@/lib/api"
import { toast } from "sonner"
import type { Site, PaginatedResponse } from "@/types"
import { Plus, MapPin, Pencil, Trash2 } from "lucide-react"
import { SiteFormDialog } from "@/components/modules/sites/site-form-dialog"

export default function SitesPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [formOpen, setFormOpen] = useState(false)
  const [editSite, setEditSite] = useState<Site | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const debouncedSearch = useDebounce(search, 350)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["sites", page, debouncedSearch],
    queryFn: () => api.get<PaginatedResponse<Site>>(`/sites/?page=${page}&page_size=20`),
  })

  const filtered = data?.items.filter((s) =>
    s.name.toLowerCase().includes(debouncedSearch.toLowerCase())
  )

  const openCreate = () => {
    setEditSite(null)
    setFormOpen(true)
  }

  const openEdit = (site: Site) => {
    setEditSite(site)
    setFormOpen(true)
  }

  const handleDelete = async (site: Site) => {
    if (!window.confirm(`Delete site "${site.name}"? This cannot be undone.`)) return
    setDeletingId(site.id)
    try {
      await api.delete(`/sites/${site.id}`)
      toast.success("Site deleted")
      refetch()
    } catch (err) {
      toast.error("Failed to delete site", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <Topbar
        title="Sites"
        description="Deployment locations across all clients"
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Site
          </Button>
        }
      />

      <div className="space-y-4 p-6">
        <TableToolbar search={search} onSearchChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search sites…" />

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Site Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Shift</TableHead>
                <TableHead className="text-right">Guards Required</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">Loading sites…</TableCell></TableRow>
              ) : filtered?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    <MapPin className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No sites found.
                  </TableCell>
                </TableRow>
              ) : (
                filtered?.map((site) => (
                  <TableRow key={site.id}>
                    <TableCell className="font-mono text-xs">{site.site_code}</TableCell>
                    <TableCell>
                      <Link href={`/sites/${site.id}`} className="font-medium text-foreground hover:text-accent">
                        {site.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{site.clients?.name ?? "—"}</TableCell>
                    <TableCell className="text-sm capitalize">{site.shift_structure}</TableCell>
                    <TableCell className="tabular text-right">{site.guards_required}</TableCell>
                    <TableCell><StatusBadge status={site.status} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(site)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(site)}
                          disabled={deletingId === site.id}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> {deletingId === site.id ? "…" : "Delete"}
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

      <SiteFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSuccess={() => refetch()}
        site={editSite ?? undefined}
      />
    </div>
  )
}

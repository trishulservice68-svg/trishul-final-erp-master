"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { StatusBadge } from "@/components/modules/status-badge"
import { Badge } from "@/components/ui/badge"
import { api, downloadExcel } from "@/lib/api"
import { toast } from "sonner"
import type { Company } from "@/types"
import { Building2, Plus, Pencil, Trash2, FileDown } from "lucide-react"
import { CompanyFormDialog } from "@/components/modules/companies/company-form-dialog"

export default function CompaniesPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [editCompany, setEditCompany] = useState<Company | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["companies"],
    queryFn: () => api.get<Company[]>("/companies/"),
  })

  const handleExport = async () => {
    try {
      await downloadExcel("/exports/download/companies", "companies")
      toast.success("Companies exported to Excel")
    } catch (err) {
      toast.error("Export failed", { description: err instanceof Error ? err.message : undefined })
    }
  }

  const openCreate = () => {
    setEditCompany(null)
    setFormOpen(true)
  }

  const openEdit = (company: Company) => {
    setEditCompany(company)
    setFormOpen(true)
  }

  const handleDelete = async (company: Company) => {
    if (!window.confirm(`Delete company "${company.name}"? This cannot be undone.`)) return
    setDeletingId(company.id)
    try {
      await api.delete(`/companies/${company.id}`)
      toast.success("Company deleted")
      refetch()
    } catch (err) {
      toast.error("Failed to delete company", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <Topbar
        title="Companies"
        description="Operating entities — GST & Non-GST"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <FileDown className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Company
            </Button>
          </>
        }
      />

      <div className="p-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-lg bg-secondary" />
            ))}
          </div>
        ) : !data?.length ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Building2 className="mb-2 h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm">No companies found. Add your first company to get started.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data?.map((company) => (
              <Card key={company.id}>
                <CardContent className="p-5">
                  <div className="mb-3 flex items-start justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Building2 className="h-4.5 w-4.5" />
                    </div>
                    <StatusBadge status={company.status} />
                  </div>
                  <h3 className="font-semibold text-foreground">{company.name}</h3>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant={company.company_type === "gst" ? "default" : "secondary"}>
                      {company.company_type === "gst" ? "GST Registered" : "Non-GST"}
                    </Badge>
                  </div>
                  {company.gst_number && (
                    <p className="mt-2 font-mono text-xs text-muted-foreground">GST: {company.gst_number}</p>
                  )}
                  {company.pan_number && (
                    <p className="font-mono text-xs text-muted-foreground">PAN: {company.pan_number}</p>
                  )}
                  {company.city && (
                    <p className="mt-2 text-xs text-muted-foreground">{company.city}, {company.state}</p>
                  )}
                  <div className="mt-3 flex items-center gap-1 border-t pt-3">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(company)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(company)}
                      disabled={deletingId === company.id}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> {deletingId === company.id ? "…" : "Delete"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <CompanyFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSuccess={() => refetch()}
        company={editCompany ?? undefined}
      />
    </div>
  )
}

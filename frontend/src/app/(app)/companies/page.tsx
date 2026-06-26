"use client"

import { useQuery } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Card, CardContent } from "@/components/ui/card"
import { StatusBadge } from "@/components/modules/status-badge"
import { Badge } from "@/components/ui/badge"
import { api } from "@/lib/api"
import type { Company } from "@/types"
import { Building2 } from "lucide-react"

export default function CompaniesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["companies"],
    queryFn: () => api.get<Company[]>("/companies/"),
  })

  return (
    <div>
      <Topbar title="Companies" description="7 operating entities — GST & Non-GST" />

      <div className="p-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-lg bg-secondary" />
            ))}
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
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

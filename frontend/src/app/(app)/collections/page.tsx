"use client"

import { useQuery } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { useCompanyFilter } from "@/hooks/use-company-filter"
import { api } from "@/lib/api"
import { formatCurrency } from "@/lib/utils"
import { Landmark } from "lucide-react"

interface OutstandingInvoice {
  id: string
  invoice_number: string
  client_id: string
  outstanding: number
  aging_bucket: string
  aging_days: number
}

const BUCKET_LABELS: Record<string, string> = {
  current: "Current",
  "0_30": "0–30 days",
  "31_60": "31–60 days",
  "61_90": "61–90 days",
  "90_plus": "90+ days",
}

const BUCKET_VARIANT: Record<string, "secondary" | "warning" | "destructive"> = {
  current: "secondary",
  "0_30": "secondary",
  "31_60": "warning",
  "61_90": "warning",
  "90_plus": "destructive",
}

export default function CollectionsPage() {
  const { companyId } = useCompanyFilter()

  const { data, isLoading } = useQuery({
    queryKey: ["outstanding", companyId],
    queryFn: () =>
      api.get<OutstandingInvoice[]>(`/invoices/outstanding${companyId ? `?company_id=${companyId}` : ""}`),
  })

  const totalsByBucket = data?.reduce<Record<string, number>>((acc, inv) => {
    acc[inv.aging_bucket] = (acc[inv.aging_bucket] || 0) + inv.outstanding
    return acc
  }, {}) ?? {}

  return (
    <div>
      <Topbar title="Collections" description="Outstanding receivables & aging analysis" />

      <div className="space-y-6 p-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Object.entries(BUCKET_LABELS).map(([key, label]) => (
            <Card key={key}>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground">{label}</p>
                <p className="tabular mt-1 text-lg font-semibold">{formatCurrency(totalsByBucket[key] ?? 0)}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead className="text-right">Aging (days)</TableHead>
                <TableHead>Bucket</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
              ) : data?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                    <Landmark className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No outstanding invoices. All collections up to date.
                  </TableCell>
                </TableRow>
              ) : (
                data?.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-mono text-xs">{inv.invoice_number}</TableCell>
                    <TableCell className="tabular text-right font-semibold">{formatCurrency(inv.outstanding)}</TableCell>
                    <TableCell className="tabular text-right">{inv.aging_days}</TableCell>
                    <TableCell>
                      <Badge variant={BUCKET_VARIANT[inv.aging_bucket] ?? "secondary"}>
                        {BUCKET_LABELS[inv.aging_bucket] ?? inv.aging_bucket}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  )
}

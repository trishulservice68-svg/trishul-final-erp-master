"use client"

import { useQuery } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { StatCard } from "@/components/modules/stat-card"
import { useCompanyFilter } from "@/hooks/use-company-filter"
import { api } from "@/lib/api"
import { formatCurrency, formatNumber } from "@/lib/utils"
import type { DashboardSummary } from "@/types"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  IndianRupee,
  Landmark,
  AlertTriangle,
  TrendingUp,
  ShieldCheck,
  Users2,
  UserX,
  MapPin,
} from "lucide-react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts"

export default function DashboardPage() {
  const { companyId } = useCompanyFilter()

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-summary", companyId],
    queryFn: () =>
      api.get<DashboardSummary>(`/dashboard/summary${companyId ? `?company_id=${companyId}` : ""}`),
  })

  const agingData = data
    ? Object.entries(data.financial.aging_buckets).map(([bucket, amount]) => ({
        bucket: bucket.replace("_", "-").replace("plus", "+"),
        amount,
      }))
    : []

  return (
    <div>
      <Topbar
        title="Dashboard"
        description={companyId ? "Company-wise view" : "Consolidated group view — all 7 entities"}
      />

      <div className="space-y-6 p-6">
        {isLoading || !data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-lg bg-secondary" />
            ))}
          </div>
        ) : (
          <>
            {/* Financial KPIs */}
            <div>
              <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Financial Metrics</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Monthly Revenue"
                  value={formatCurrency(data.financial.monthly_revenue)}
                  icon={IndianRupee}
                  accent="default"
                />
                <StatCard
                  label="Collection Received"
                  value={formatCurrency(data.financial.collection_received)}
                  icon={Landmark}
                  accent="success"
                />
                <StatCard
                  label="Outstanding Receivables"
                  value={formatCurrency(data.financial.outstanding_receivables)}
                  icon={AlertTriangle}
                  accent="warning"
                />
                <StatCard
                  label="Profit Estimate"
                  value={formatCurrency(data.financial.profit_estimate)}
                  icon={TrendingUp}
                  accent={data.financial.profit_estimate >= 0 ? "success" : "destructive"}
                />
              </div>
            </div>

            {/* Operational KPIs */}
            <div>
              <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Operational Metrics</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Active Guards"
                  value={formatNumber(data.operational.active_guards)}
                  icon={ShieldCheck}
                  accent="default"
                />
                <StatCard
                  label="Active Clients"
                  value={formatNumber(data.operational.active_clients)}
                  icon={Users2}
                  accent="default"
                />
                <StatCard
                  label="Open Vacancies"
                  value={formatNumber(data.operational.open_vacancies)}
                  icon={UserX}
                  accent={data.operational.open_vacancies > 0 ? "warning" : "success"}
                />
                <StatCard
                  label="Deployment Rate"
                  value={`${data.operational.deployment_rate}%`}
                  icon={MapPin}
                  accent="default"
                />
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Revenue vs Collection (6 months)</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={data.charts.revenue_trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" fontSize={12} stroke="hsl(var(--muted-foreground))" />
                      <YAxis fontSize={12} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                      <Tooltip
                        formatter={(value: number) => formatCurrency(value)}
                        contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                      />
                      <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} name="Revenue" />
                      <Line type="monotone" dataKey="collection" stroke="hsl(var(--accent))" strokeWidth={2} dot={false} name="Collection" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Outstanding Aging</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={agingData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="bucket" fontSize={11} stroke="hsl(var(--muted-foreground))" />
                      <YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} />
                      <Tooltip
                        formatter={(value: number) => formatCurrency(value)}
                        contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                      />
                      <Bar dataKey="amount" fill="hsl(var(--warning))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

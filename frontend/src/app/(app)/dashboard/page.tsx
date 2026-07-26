"use client"

import { useState } from "react"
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
  FileText,
  CheckCircle2,
} from "lucide-react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts"

export default function DashboardPage() {
  const { companyId } = useCompanyFilter()

  // Default to current month for the month picker
  const now = new Date()
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr)

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-summary", companyId, selectedMonth],
    queryFn: () =>
      api.get<DashboardSummary>(
        `/dashboard/summary${companyId ? `?company_id=${companyId}` : ""}${selectedMonth ? `${companyId ? "&" : "?"}month=${selectedMonth}` : ""}`
      ),
  })

  return (
    <div>
      <Topbar
        title="Dashboard"
        description={companyId ? "Company-wise view" : "Consolidated group view — all entities"}
      />

      <div className="space-y-6 p-4 sm:p-6">
        {isLoading || !data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-lg bg-secondary" />
            ))}
          </div>
        ) : (
          <>
            {/* Month Selector */}
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-medium text-muted-foreground">Month:</label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              />
              <span className="text-xs text-muted-foreground">
                Data shown for the selected month
              </span>
            </div>

            {/* Invoice Stats */}
            <div>
              <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Invoices</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Total Invoices Raised"
                  value={formatNumber(data.financial.total_invoices)}
                  icon={FileText}
                  accent="default"
                />
                <StatCard
                  label="Paid Invoices"
                  value={formatNumber(data.financial.paid_invoices)}
                  icon={CheckCircle2}
                  accent="success"
                />
                <StatCard
                  label="Invoice Amount (Revenue)"
                  value={formatCurrency(data.financial.monthly_revenue)}
                  icon={IndianRupee}
                  accent="default"
                />
                <StatCard
                  label="Amount Received (Collection)"
                  value={formatCurrency(data.financial.collection_received)}
                  icon={Landmark}
                  accent="success"
                />
              </div>
            </div>

            {/* Financial KPIs */}
            <div>
              <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Financial Summary</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Outstanding Receivables"
                  value={formatCurrency(data.financial.outstanding_receivables)}
                  icon={AlertTriangle}
                  accent={data.financial.outstanding_receivables > 0 ? "warning" : "success"}
                />
                <StatCard
                  label="Payroll Cost"
                  value={formatCurrency(data.financial.payroll_cost)}
                  icon={TrendingUp}
                  accent="default"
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
              <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Operations</h2>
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
              </div>
            </div>

            {/* Chart — Invoice Raised vs Amount Received (Financial Year) */}
            <Card>
              <CardHeader>
                <CardTitle>Invoice Raised vs Amount Received</CardTitle>
                <p className="text-xs text-muted-foreground">Financial Year (Apr–Mar) — 12 months</p>
              </CardHeader>
              <CardContent>
                <div className="w-full overflow-x-auto">
                  <div className="min-w-[320px]">
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={data.charts.revenue_trend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="month" fontSize={12} stroke="hsl(var(--muted-foreground))" />
                        <YAxis
                          fontSize={12}
                          stroke="hsl(var(--muted-foreground))"
                          tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`}
                          width={60}
                        />
                        <Tooltip
                          formatter={(value: number) => formatCurrency(value)}
                          contentStyle={{
                            background: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="invoice_raised"
                          stroke="hsl(var(--primary))"
                          strokeWidth={2}
                          dot={false}
                          name="Invoice Raised"
                        />
                        <Line
                          type="monotone"
                          dataKey="amount_received"
                          stroke="hsl(var(--accent))"
                          strokeWidth={2}
                          dot={false}
                          name="Amount Received"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}

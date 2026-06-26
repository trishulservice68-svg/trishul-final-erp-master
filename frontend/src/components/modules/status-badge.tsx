import { Badge } from "@/components/ui/badge"

const STATUS_STYLES: Record<string, "success" | "destructive" | "secondary" | "warning"> = {
  active: "success",
  inactive: "secondary",
  paid: "success",
  draft: "secondary",
  generated: "secondary",
  sent: "warning",
  partially_paid: "warning",
  overdue: "destructive",
  present: "success",
  absent: "destructive",
  half_day: "warning",
  weekly_off: "secondary",
  holiday: "secondary",
  overtime: "warning",
}

export function StatusBadge({ status }: { status: string }) {
  const variant = STATUS_STYLES[status] ?? "secondary"
  const label = status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  return <Badge variant={variant}>{label}</Badge>
}

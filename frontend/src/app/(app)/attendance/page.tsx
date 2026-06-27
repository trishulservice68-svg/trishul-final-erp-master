"use client"

import { useState, useRef } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Topbar } from "@/components/layout/topbar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatusBadge } from "@/components/modules/status-badge"
import { AttendanceFormDialog } from "@/components/modules/attendance/attendance-form-dialog"
import { api, API_BASE_URL } from "@/lib/api"
import { createClient } from "@/lib/supabase/client"
import type { Attendance, PaginatedResponse, Site } from "@/types"
import { Upload, CalendarCheck, Plus } from "lucide-react"
import { toast } from "sonner"

export default function AttendancePage() {
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split("T")[0])
  const [siteFilter, setSiteFilter] = useState<string>("")
  const [uploading, setUploading] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()

  const { data: sites } = useQuery({
    queryKey: ["sites-list"],
    queryFn: () => api.get<PaginatedResponse<Site>>("/sites/?page=1&page_size=100"),
  })

  const { data, isLoading } = useQuery({
    queryKey: ["attendance", dateFilter, siteFilter],
    queryFn: () =>
      api.get<PaginatedResponse<Attendance>>(
        `/attendance/?date_from=${dateFilter}&date_to=${dateFilter}${siteFilter ? `&site_id=${siteFilter}` : ""}&page_size=100`
      ),
  })

  const refetch = () => queryClient.invalidateQueries({ queryKey: ["attendance"] })

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !siteFilter) {
      toast.error("Please select a site before uploading")
      return
    }
    setUploading(true)
    try {
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      const formData = new FormData()
      formData.append("file", file)

      const res = await fetch(`${API_BASE_URL}/attendance/upload-excel?site_id=${siteFilter}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session?.access_token}` },
        body: formData,
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.detail)

      toast.success(`${result.success_count} records uploaded`, {
        description: result.error_count > 0 ? `${result.error_count} rows had errors` : undefined,
      })
      refetch()
    } catch (err) {
      toast.error("Upload failed", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  return (
    <div>
      <Topbar
        title="Attendance"
        description="Daily attendance tracking — manual entry or bulk Excel upload"
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleFileUpload}
            />
            <Button
              variant="outline"
              onClick={() => {
                if (!siteFilter) {
                  toast.error("Select a site first", { description: "Choose a site from the filter below before uploading attendance" })
                  return
                }
                fileInputRef.current?.click()
              }}
              disabled={uploading}
            >
              <Upload className="h-4 w-4" />
              {uploading ? "Uploading…" : "Bulk Upload Excel"}
            </Button>
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" />
              Mark Attendance
            </Button>
          </>
        }
      />

      <AttendanceFormDialog open={formOpen} onOpenChange={setFormOpen} onSuccess={refetch} />

      <div className="space-y-4 p-6">
        <div className="flex items-center gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Date</Label>
            <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="w-44" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Site</Label>
            <Select value={siteFilter} onValueChange={setSiteFilter}>
              <SelectTrigger className="w-56"><SelectValue placeholder="All sites" /></SelectTrigger>
              <SelectContent>
                {sites?.items.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee Code</TableHead>
                <TableHead>Guard Name</TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Shift</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">OT Hours</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
              ) : data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                    <CalendarCheck className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                    No attendance records for this date.
                  </TableCell>
                </TableRow>
              ) : (
                data?.items.map((att) => (
                  <TableRow key={att.id}>
                    <TableCell className="font-mono text-xs">{att.guards?.employee_code}</TableCell>
                    <TableCell className="font-medium">{att.guards?.full_name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{att.sites?.name}</TableCell>
                    <TableCell className="text-sm capitalize">{att.shift}</TableCell>
                    <TableCell><StatusBadge status={att.status} /></TableCell>
                    <TableCell className="tabular text-right">{att.ot_hours || "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>

        <p className="text-xs text-muted-foreground">
          Excel format: Employee Code | Date (YYYY-MM-DD) | Shift (day/night/rotating) | Status (present/absent/half_day/weekly_off/holiday/overtime) | OT Hours
        </p>
      </div>
    </div>
  )
}

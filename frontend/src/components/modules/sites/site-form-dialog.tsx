"use client"

import { useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { api } from "@/lib/api"
import { toast } from "sonner"
import type { Client, PaginatedResponse, Site } from "@/types"

interface SiteFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  site?: Site
}

const initialForm = {
  name: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  client_id: "",
  guards_required: "1",
  shift_structure: "day",
  notes: "",
}

export function SiteFormDialog({ open, onOpenChange, onSuccess, site }: SiteFormDialogProps) {
  const isEdit = !!site
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ ...initialForm })

  const { data: clientsData } = useQuery({
    queryKey: ["clients-active-for-select"],
    queryFn: () => api.get<PaginatedResponse<Client>>("/clients/?status=active&page_size=100"),
  })

  useEffect(() => {
    if (!open) return
    if (site) {
      setForm({
        name: site.name ?? "",
        address: site.address ?? "",
        city: site.city ?? "",
        state: site.state ?? "",
        pincode: site.pincode ?? "",
        client_id: site.client_id ?? "",
        guards_required: String(site.guards_required ?? "1"),
        shift_structure: site.shift_structure ?? "day",
        notes: site.notes ?? "",
      })
    } else {
      setForm({ ...initialForm })
    }
  }, [open, site])

  const update = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const body = {
        ...form,
        guards_required: parseInt(form.guards_required || "1"),
      }
      if (isEdit && site) {
        await api.put(`/sites/${site.id}`, body)
        toast.success("Site updated successfully")
      } else {
        await api.post("/sites/", body)
        toast.success("Site added successfully")
      }
      onSuccess()
      onOpenChange(false)
      if (!isEdit) setForm({ ...initialForm })
    } catch (err) {
      toast.error(isEdit ? "Failed to update site" : "Failed to add site", {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Site" : "Add New Site"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update site details." : "Enter site details. Site code will be auto-generated."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Basic Info */}
            <div className="col-span-2 space-y-2">
              <Label>Site Name *</Label>
              <Input required value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. ABC Tower Gate" />
            </div>

            {/* Client Assignment */}
            <div className="col-span-2 space-y-2">
              <Label>Assign to Client *</Label>
              <Select required value={form.client_id} onValueChange={(v) => update("client_id", v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a client" />
                </SelectTrigger>
                <SelectContent>
                  {clientsData?.items?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.client_code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Address */}
            <div className="col-span-2 space-y-2">
              <Label>Address</Label>
              <Input value={form.address} onChange={(e) => update("address", e.target.value)} placeholder="Full site address" />
            </div>
            <div className="space-y-2">
              <Label>City</Label>
              <Input value={form.city} onChange={(e) => update("city", e.target.value)} placeholder="e.g. Noida" />
            </div>
            <div className="space-y-2">
              <Label>State</Label>
              <Input value={form.state} onChange={(e) => update("state", e.target.value)} placeholder="e.g. Uttar Pradesh" />
            </div>
            <div className="space-y-2">
              <Label>Pincode</Label>
              <Input value={form.pincode} onChange={(e) => update("pincode", e.target.value)} placeholder="e.g. 201301" />
            </div>

            {/* Operational */}
            <div className="space-y-2">
              <Label>Guards Required *</Label>
              <Input required type="number" min="1" value={form.guards_required} onChange={(e) => update("guards_required", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Shift Structure</Label>
              <Select value={form.shift_structure} onValueChange={(v) => update("shift_structure", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="day">Day</SelectItem>
                  <SelectItem value="night">Night</SelectItem>
                  <SelectItem value="rotating">Rotating</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Notes */}
            <div className="col-span-2 space-y-2">
              <Label>Notes</Label>
              <Input value={form.notes} onChange={(e) => update("notes", e.target.value)} placeholder="Any additional notes…" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !form.client_id}>
              {loading ? "Saving…" : isEdit ? "Save Changes" : "Save Site"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

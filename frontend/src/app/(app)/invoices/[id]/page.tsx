"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/modules/status-badge"
import { InvoiceFormDialog } from "@/components/modules/invoices/invoice-form-dialog"
import { api } from "@/lib/api"
import { formatDate } from "@/lib/utils"
import { amountInWords } from "@/lib/number-to-words"
import { toast } from "sonner"
import { ArrowLeft, Download, Pencil, CheckCircle2, RotateCcw } from "lucide-react"
import type { Invoice } from "@/types"

// Two-decimal Indian grouping; negatives shown as (-)N to match the Tally layout.
function money(n: number | string | null | undefined): string {
  const num = typeof n === "string" ? parseFloat(n) : n ?? 0
  const abs = Math.abs(num).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return num < 0 ? `(-)${abs}` : abs
}

export default function InvoiceDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  const queryClient = useQueryClient()
  const [editOpen, setEditOpen] = useState(false)
  const [statusLoading, setStatusLoading] = useState(false)

  const { data: invoice, isLoading } = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => api.get<Invoice>(`/invoices/${id}`),
  })

  const refetch = () => {
    queryClient.invalidateQueries({ queryKey: ["invoice", id] })
    queryClient.invalidateQueries({ queryKey: ["invoices"] })
  }

  const isPaid = invoice?.status === "paid"

  const togglePaid = async () => {
    if (!invoice) return
    setStatusLoading(true)
    const newStatus = isPaid ? "sent" : "paid"
    try {
      await api.put(`/invoices/${invoice.id}/status?new_status=${newStatus}`)
      toast.success(isPaid ? "Marked as unpaid" : "Marked as paid")
      refetch()
    } catch (err) {
      toast.error("Failed to update status", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setStatusLoading(false)
    }
  }

  if (isLoading) {
    return <div className="p-10 text-center text-sm text-muted-foreground">Loading…</div>
  }
  if (!invoice) {
    return (
      <div className="p-10 text-center text-sm text-muted-foreground">
        Invoice not found. <Link href="/invoices" className="underline">Back to invoices</Link>
      </div>
    )
  }

  const company = invoice.companies
  const client = invoice.clients
  const items = invoice.line_items ?? []
  const consigneeName = invoice.consignee_name || client?.name
  const consigneeAddress = invoice.consignee_address || client?.billing_address

  const clientAddressLine = [client?.billing_address, client?.billing_city, client?.billing_state, client?.billing_pincode]
    .filter(Boolean)
    .join(", ")
  const companyAddressLine = [company?.address, company?.city, company?.state, company?.pincode]
    .filter(Boolean)
    .join(", ")

  return (
    <div>
      {/* Action bar — hidden when printing */}
      <div className="no-print sticky top-0 z-10 flex items-center justify-between border-b bg-background px-6 py-3">
        <Button variant="ghost" size="sm" onClick={() => router.push("/invoices")}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <div className="flex items-center gap-2">
          <StatusBadge status={invoice.status} />
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" /> Edit
          </Button>
          <Button
            variant={isPaid ? "outline" : "default"}
            size="sm"
            onClick={togglePaid}
            disabled={statusLoading}
          >
            {isPaid ? <RotateCcw className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {isPaid ? "Mark Unpaid" : "Mark Paid"}
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Download className="h-4 w-4" /> Download PDF
          </Button>
        </div>
      </div>

      <InvoiceFormDialog open={editOpen} onOpenChange={setEditOpen} onSuccess={refetch} invoice={invoice} />

      {/* Printable invoice */}
      <div className="flex justify-center bg-muted/30 p-6 print:bg-white print:p-0">
        <div className="print-invoice w-full max-w-3xl border border-black bg-white text-[13px] text-black">
          {/* Header */}
          <div className="grid grid-cols-2 border-b border-black">
            <div className="border-r border-black p-3">
              <p className="text-base font-bold">{company?.name}</p>
              {companyAddressLine && <p className="whitespace-pre-line">{companyAddressLine}</p>}
              {company?.pan_number && <p>PAN No - {company.pan_number}</p>}
              {company?.gst_number && <p>GSTIN - {company.gst_number}</p>}
              {company?.email && <p>E-Mail : {company.email}</p>}
              {company?.phone && <p>Phone : {company.phone}</p>}
            </div>
            <div className="p-3">
              <p className="text-center text-lg font-bold tracking-wide">INVOICE</p>
              <div className="mt-2 grid grid-cols-2 gap-y-1">
                <span className="text-muted-foreground">Invoice No.</span>
                <span className="font-medium">{invoice.invoice_number}</span>
                <span className="text-muted-foreground">Dated</span>
                <span className="font-medium">{formatDate(invoice.issued_date)}</span>
                <span className="text-muted-foreground">Billing Month</span>
                <span className="font-medium">{formatDate(invoice.billing_month)}</span>
                <span className="text-muted-foreground">Due Date</span>
                <span className="font-medium">{formatDate(invoice.due_date)}</span>
              </div>
            </div>
          </div>

          {/* Buyer / Consignee */}
          <div className="grid grid-cols-2 border-b border-black">
            <div className="border-r border-black p-3">
              <p className="text-xs text-muted-foreground">Buyer (Bill to)</p>
              <p className="font-semibold">{client?.name}</p>
              {clientAddressLine && <p className="whitespace-pre-line">{clientAddressLine}</p>}
              {client?.gst_number && <p>GSTIN : {client.gst_number}</p>}
              {client?.contact_person && <p>Contact : {client.contact_person}</p>}
            </div>
            <div className="p-3">
              <p className="text-xs text-muted-foreground">Consignee (Ship to)</p>
              <p className="font-semibold">{consigneeName}</p>
              {consigneeAddress && <p className="whitespace-pre-line">{consigneeAddress}</p>}
            </div>
          </div>

          {/* Line items */}
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-black text-left">
                <th className="w-10 border-r border-black px-2 py-1.5 text-center">Sl No.</th>
                <th className="border-r border-black px-2 py-1.5">Description of Goods</th>
                <th className="w-24 border-r border-black px-2 py-1.5 text-right">Quantity</th>
                <th className="w-24 border-r border-black px-2 py-1.5 text-right">Rate</th>
                <th className="w-28 px-2 py-1.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((li, idx) => (
                <tr key={li.id ?? idx} className="align-top">
                  <td className="border-r border-black px-2 py-1 text-center">{idx + 1}</td>
                  <td className="border-r border-black px-2 py-1">{li.description}</td>
                  <td className="border-r border-black px-2 py-1 text-right">
                    {money(li.quantity)} {li.unit}
                  </td>
                  <td className="border-r border-black px-2 py-1 text-right">{money(li.rate)}</td>
                  <td className="px-2 py-1 text-right">{money(li.amount)}</td>
                </tr>
              ))}
              {/* Spacer to give the table body some height like the template */}
              <tr>
                <td className="border-r border-black px-2 py-3" />
                <td className="border-r border-black" />
                <td className="border-r border-black" />
                <td className="border-r border-black" />
                <td />
              </tr>
              {Number(invoice.gst_amount) > 0 && (
                <tr className="border-t border-black">
                  <td className="border-r border-black" />
                  <td className="border-r border-black px-2 py-1 text-right font-medium">GST @ {invoice.gst_rate ?? 18}%</td>
                  <td className="border-r border-black" />
                  <td className="border-r border-black" />
                  <td className="px-2 py-1 text-right">{money(invoice.gst_amount)}</td>
                </tr>
              )}
              <tr className="border-t border-black font-bold">
                <td className="border-r border-black" />
                <td className="border-r border-black px-2 py-1.5 text-right">Total</td>
                <td className="border-r border-black" />
                <td className="border-r border-black" />
                <td className="px-2 py-1.5 text-right">{money(invoice.total_amount)}</td>
              </tr>
            </tbody>
          </table>

          {/* Amount in words */}
          <div className="border-t border-black p-3">
            <p className="text-xs text-muted-foreground">Amount Chargeable (in words)</p>
            <p className="font-semibold">{amountInWords(invoice.total_amount)}</p>
          </div>

          {/* Remarks + Bank details */}
          <div className="grid grid-cols-2 border-t border-black">
            <div className="border-r border-black p-3">
              {invoice.remarks && (
                <>
                  <p className="text-xs text-muted-foreground">Remarks:</p>
                  <p className="whitespace-pre-line">{invoice.remarks}</p>
                </>
              )}
              <p className="mt-3 text-xs text-muted-foreground">Declaration</p>
              <p className="text-xs">
                We declare that this invoice shows the actual price of the services described and that all
                particulars are true and correct.
              </p>
            </div>
            <div className="p-3">
              <p className="text-xs text-muted-foreground">Company&apos;s Bank Details</p>
              {company?.bank_name && <p>Bank Name : {company.bank_name}</p>}
              {company?.account_number && <p>A/c No. : {company.account_number}</p>}
              {company?.ifsc_code && <p>IFSC Code : {company.ifsc_code}</p>}
              {company?.branch_name && <p>Branch : {company.branch_name}</p>}
              <div className="mt-6 text-right">
                <p>for {company?.name}</p>
                <p className="mt-6 text-xs text-muted-foreground">Authorised Signatory</p>
              </div>
            </div>
          </div>

          <p className="border-t border-black py-1.5 text-center text-xs text-muted-foreground">
            This is a Computer Generated Invoice
          </p>
        </div>
      </div>
    </div>
  )
}

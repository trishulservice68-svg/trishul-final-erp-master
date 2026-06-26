import type { Metadata } from "next"
import "./globals.css"
import { AuthProvider } from "@/hooks/use-auth"
import { QueryProvider } from "@/components/providers/query-provider"
import { Toaster } from "sonner"

export const metadata: Metadata = {
  title: "Trishul Security ERP",
  description: "Operations, payroll & billing management for Trishul Security Services",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <QueryProvider>
          <AuthProvider>
            {children}
            <Toaster position="top-right" richColors />
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  )
}

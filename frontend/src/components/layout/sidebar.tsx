"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { useAuth, ROLE_LABELS } from "@/hooks/use-auth"
import {
  LayoutDashboard,
  Building2,
  Users2,
  MapPin,
  ShieldCheck,
  CalendarCheck,
  Wallet,
  Shirt,
  Banknote,
  FileText,
  Landmark,
  Receipt,
  CalendarRange,
  LogOut,
  ChevronsLeftRight,
} from "lucide-react"
import { Button } from "@/components/ui/button"

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/companies", label: "Companies", icon: Building2 },
  { href: "/clients", label: "Clients", icon: Users2 },
  { href: "/sites", label: "Sites", icon: MapPin },
  { href: "/guards", label: "Guards", icon: ShieldCheck },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/attendance-weekly", label: "Weekly Attendance", icon: CalendarRange },
  { href: "/advances", label: "Advances (Kharchi)", icon: Wallet },
  { href: "/uniforms", label: "Uniforms", icon: Shirt },
  { href: "/payroll", label: "Payroll", icon: Banknote },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/collections", label: "Collections", icon: Landmark },
  { href: "/expenses", label: "Expenses", icon: Receipt },
]

export function Sidebar() {
  const pathname = usePathname()
  const { profile, signOut } = useAuth()

  return (
    <aside className="flex h-screen w-60 flex-col border-r border-border bg-primary text-primary-foreground">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent">
          <ShieldCheck className="h-5 w-5 text-accent-foreground" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold">Trishul Security</p>
          <p className="text-[11px] text-primary-foreground/50">ERP Control Panel</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto scrollbar-thin px-2 py-3">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/")
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-primary-foreground/70 hover:bg-white/5 hover:text-primary-foreground"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-2 rounded-md px-2 py-1.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-xs font-semibold">
            {profile?.email?.[0]?.toUpperCase() ?? "?"}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-xs font-medium">{profile?.email ?? "—"}</p>
            <p className="truncate text-[11px] text-primary-foreground/50">
              {profile ? ROLE_LABELS[profile.role] : ""}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-primary-foreground/70 hover:bg-white/5 hover:text-primary-foreground"
          onClick={signOut}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </aside>
  )
}

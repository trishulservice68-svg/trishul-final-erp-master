"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from "react"
import { createClient } from "@/lib/supabase/client"
import { api } from "@/lib/api"
import type { UserRole } from "@/types"
import type { User } from "@supabase/supabase-js"

interface CurrentUserProfile {
  id: string
  email: string
  role: UserRole
  company_ids: string[]
}

interface AuthContextValue {
  user: User | null
  profile: CurrentUserProfile | null
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  signOut: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<CurrentUserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      setUser(session?.user ?? null)
      if (session?.user) {
        try {
          const me = await api.get<CurrentUserProfile>("/auth/me")
          setProfile(me)
        } catch {
          setProfile(null)
        }
      }
      setLoading(false)
    }
    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        try {
          const me = await api.get<CurrentUserProfile>("/auth/me")
          setProfile(me)
        } catch {
          setProfile(null)
        }
      } else {
        setProfile(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)

// Role display helper
export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  owner: "Owner",
  hr_executive: "HR Executive",
  accounts_executive: "Accounts Executive",
  operations_manager: "Operations Manager",
  site_supervisor: "Site Supervisor",
  client_portal: "Client",
  guard_portal: "Guard",
}

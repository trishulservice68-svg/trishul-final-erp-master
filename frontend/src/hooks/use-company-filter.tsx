"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from "react"
import { api } from "@/lib/api"
import type { Company } from "@/types"

interface CompanyFilterContextValue {
  companyId: string | null
  setCompanyId: (id: string | null) => void
  companies: Company[]
}

const CompanyFilterContext = createContext<CompanyFilterContextValue>({
  companyId: null,
  setCompanyId: () => {},
  companies: [],
})

export function CompanyFilterProvider({ children }: { children: ReactNode }) {
  const [companyId, setCompanyId] = useState<string | null>(null)
  const [companies, setCompanies] = useState<Company[]>([])

  useEffect(() => {
    api.get<Company[]>("/companies/?status=active").then(setCompanies).catch(() => {})
  }, [])

  return (
    <CompanyFilterContext.Provider value={{ companyId, setCompanyId, companies }}>
      {children}
    </CompanyFilterContext.Provider>
  )
}

export const useCompanyFilter = () => useContext(CompanyFilterContext)

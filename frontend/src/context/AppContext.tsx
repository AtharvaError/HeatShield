import React, { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../api/client'

type Role = 'citizen' | 'authority' | 'admin'

interface AppContextValue {
  darkMode: boolean
  toggleDarkMode: () => void
  role: Role
  switchDemoRole: (r: Role) => Promise<void>
  hoursOffset: number
  setHoursOffset: (h: number) => void
  heatwaveSimulated: boolean
  toggleHeatwave: () => Promise<void>
  resetDemo: () => Promise<void>
  refreshTick: number
  triggerRefresh: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [darkMode, setDarkMode] = useState(true)
  const [role, setRole] = useState<Role>(() => (localStorage.getItem('heatshield_role') as Role) || 'citizen')
  const [hoursOffset, setHoursOffset] = useState(0)
  const [heatwaveSimulated, setHeatwaveSimulated] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  const triggerRefresh = () => setRefreshTick((t) => t + 1)

  const switchDemoRole = async (r: Role) => {
    const res = await api.getDemoToken(r)
    localStorage.setItem('heatshield_token', res.access_token)
    localStorage.setItem('heatshield_role', r)
    setRole(r)
    triggerRefresh()
  }

  const toggleHeatwave = async () => {
    const next = !heatwaveSimulated
    await api.toggleHeatwave(next)
    setHeatwaveSimulated(next)
    triggerRefresh()
  }

  const resetDemo = async () => {
    await api.resetDemo()
    setHeatwaveSimulated(false)
    setHoursOffset(0)
    triggerRefresh()
  }

  return (
    <AppContext.Provider
      value={{
        darkMode,
        toggleDarkMode: () => setDarkMode((d) => !d),
        role,
        switchDemoRole,
        hoursOffset,
        setHoursOffset,
        heatwaveSimulated,
        toggleHeatwave,
        resetDemo,
        refreshTick,
        triggerRefresh,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}

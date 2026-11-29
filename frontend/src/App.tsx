import { useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { Sidebar } from './components/Sidebar'
import { TopHeader } from './components/TopHeader'
import { Footer } from './components/Footer'
import { CitizenHome } from './pages/CitizenHome'
import { ZoneProfile } from './pages/ZoneProfile'
import { AuthorityCenter } from './pages/AuthorityCenter'
import { SourcesPage } from './pages/SourcesPage'
import { PitchMode } from './pages/PitchMode'
import { ZoneCompare } from './pages/ZoneCompare'

function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex">
      {/* Left Sidebar Navigation */}
      <Sidebar
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
      />

      {/* Main Content Area (Offset by sidebar width on desktop) */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
        <TopHeader onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="flex-1 pb-12">
          <Routes>
            <Route path="/" element={<CitizenHome />} />
            <Route path="/zone/:id" element={<ZoneProfile />} />
            <Route path="/authority" element={<AuthorityCenter />} />
            <Route path="/compare" element={<ZoneCompare />} />
            <Route path="/sources" element={<SourcesPage />} />
            <Route path="/pitch" element={<PitchMode />} />
          </Routes>
        </main>

        <Footer />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppLayout />
      </BrowserRouter>
    </AppProvider>
  )
}

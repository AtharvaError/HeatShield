import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import { CitizenHome } from './pages/CitizenHome'
import { ZoneProfile } from './pages/ZoneProfile'
import { AuthorityCenter } from './pages/AuthorityCenter'
import { SourcesPage } from './pages/SourcesPage'
import { PitchMode } from './pages/PitchMode'

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<CitizenHome />} />
              <Route path="/zone/:id" element={<ZoneProfile />} />
              <Route path="/authority" element={<AuthorityCenter />} />
              <Route path="/sources" element={<SourcesPage />} />
              <Route path="/pitch" element={<PitchMode />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AppProvider>
  )
}

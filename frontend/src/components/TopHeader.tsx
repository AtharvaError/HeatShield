import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Menu, Search, AlertTriangle, ThermometerSun, MapPin, Play } from 'lucide-react'
import { useApp } from '../context/AppContext'

interface TopHeaderProps {
  onOpenMobileMenu: () => void
}

export function TopHeader({ onOpenMobileMenu }: TopHeaderProps) {
  const { heatwaveSimulated } = useApp()
  const navigate = useNavigate()
  const [searchVal, setSearchVal] = useState('')

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!searchVal.trim()) return
    const id = searchVal.trim().toUpperCase()
    if (id.startsWith('NGP-')) {
      navigate(`/zone/${id}`)
    } else {
      navigate(`/?q=${encodeURIComponent(searchVal.trim())}`)
    }
  }

  return (
    <header className="sticky top-0 z-30 flex flex-col border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
      {/* Critical Heatwave / IMD Advisory Banner if simulated */}
      {heatwaveSimulated && (
        <div className="bg-red-600 text-white px-4 py-1.5 text-xs font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2 max-w-4xl mx-auto">
            <AlertTriangle className="w-4 h-4 animate-bounce shrink-0" />
            <span>
              <strong>RED ALERT (IMD Context):</strong> Extreme heat wave forecast for Nagpur. Expected peak 45.4°C. Authorities advising vulnerable citizens to stay indoors between 11:30 AM - 4:00 PM.
            </span>
          </div>
          <span className="text-[10px] uppercase font-bold tracking-wider bg-white/20 px-2 py-0.5 rounded">
            SIMULATED
          </span>
        </div>
      )}

      {/* Main Bar */}
      <div className="flex items-center justify-between h-16 px-4 sm:px-6 gap-4">
        {/* Left: Mobile Toggle & Breadcrumb / Location */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Open sidebar navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
            <span className="flex items-center gap-1.5 bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-400 px-2.5 py-1 rounded-lg text-xs font-bold">
              <MapPin className="w-3.5 h-3.5" />
              Nagpur, Maharashtra
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ThermometerSun className="w-3.5 h-3.5 text-amber-500" />
              Real-time Urban Heat Monitoring
            </span>
          </div>
        </div>

        {/* Right: Search + Pitch shortcut */}
        <div className="flex items-center gap-3">
          <form onSubmit={handleSearch} className="relative hidden sm:block w-48 md:w-64">
            <input
              type="text"
              placeholder="Search ward or NGP-01..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/50"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          </form>

          <Link
            to="/pitch"
            className="flex items-center gap-1.5 text-xs font-bold bg-gradient-to-r from-amber-500 to-orange-600 text-white px-3 py-1.5 rounded-xl shadow-sm hover:shadow-md hover:from-amber-600 hover:to-orange-700 transition"
            title="Press 'P' anytime to launch 90-second demo presentation"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span className="hidden sm:inline">Pitch Mode</span>
            <kbd className="hidden md:inline text-[9px] bg-black/20 px-1 py-0.5 rounded">P</kbd>
          </Link>
        </div>
      </div>
    </header>
  )
}

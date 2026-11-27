import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Flame, Moon, Play, ShieldAlert, Sun } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function Navbar() {
  const { t, i18n } = useTranslation()
  const { darkMode, toggleDarkMode, role, switchDemoRole } = useApp()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'p' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        navigate('/pitch')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate])

  const navLink = (to: string, label: string) => {
    const active = location.pathname === to
    return (
      <Link
        to={to}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
          active
            ? 'bg-orange-600 text-white shadow-sm'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
        }`}
      >
        {label}
      </Link>
    )
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-red-700 flex items-center justify-center text-white shadow-md">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-base leading-tight tracking-tight">{t('appTitle')}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
              Nagpur Urban Heat Intelligence • SDG 3, 11, 13
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 flex-wrap">
          {navLink('/', t('nav.citizen'))}
          {navLink('/authority', t('nav.authority'))}
          {navLink('/sources', t('nav.sources'))}
          <Link
            to="/pitch"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition ${
              location.pathname === '/pitch'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-amber-500/15 text-amber-600 dark:text-amber-300 hover:bg-amber-500/25 border border-amber-500/30'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            {t('nav.pitch')}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <select
            aria-label="Language selector"
            value={i18n.language}
            onChange={(e) => i18n.changeLanguage(e.target.value)}
            className="text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-2 py-1.5"
          >
            <option value="en">EN</option>
            <option value="hi">हिंदी</option>
            <option value="mr">मराठी</option>
          </select>

          <button
            onClick={() => switchDemoRole(role === 'authority' ? 'citizen' : 'authority')}
            title="Toggle demo role (Citizen / Authority)"
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-orange-500" />
            <span className="capitalize">{role}</span>
          </button>

          <button
            onClick={toggleDarkMode}
            aria-label="Toggle dark/light theme"
            className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
        </div>
      </div>
    </header>
  )
}

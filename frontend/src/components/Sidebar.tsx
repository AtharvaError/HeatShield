import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Flame,
  LayoutDashboard,
  ShieldAlert,
  Scale,
  Database,
  Play,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  X,
  Radio
} from 'lucide-react'
import { useApp } from '../context/AppContext'

interface SidebarProps {
  mobileOpen: boolean
  setMobileOpen: (open: boolean) => void
  collapsed: boolean
  setCollapsed: (collapsed: boolean) => void
}

export function Sidebar({ mobileOpen, setMobileOpen, collapsed, setCollapsed }: SidebarProps) {
  const { t, i18n } = useTranslation()
  const { darkMode, toggleDarkMode, role, switchDemoRole, heatwaveSimulated, toggleHeatwave } = useApp()
  const location = useLocation()

  const navItems = [
    { to: '/', label: t('nav.citizen') || 'Live Heat Map', icon: LayoutDashboard },
    { to: '/authority', label: t('nav.authority') || 'Authority Center', icon: ShieldAlert, badge: role === 'authority' ? 'Active' : undefined },
    { to: '/compare', label: 'Zone Comparison', icon: Scale, isNew: true },
    { to: '/sources', label: t('nav.sources') || 'Data Health', icon: Database },
    { to: '/pitch', label: t('nav.pitch') || '90s Guided Pitch', icon: Play, highlight: true }
  ]

  const isActive = (path: string) => {
    if (path === '/' && location.pathname === '/') return true
    if (path !== '/' && location.pathname.startsWith(path)) return true
    return false
  }

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 ease-in-out ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-slate-200 dark:border-slate-800">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 overflow-hidden"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 via-amber-500 to-red-600 flex items-center justify-center text-white shadow-md shadow-orange-500/20 shrink-0">
              <Flame className="w-5 h-5 animate-pulse" />
            </div>
            {!collapsed && (
              <div className="flex flex-col">
                <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-orange-600 via-amber-500 to-red-600 bg-clip-text text-transparent">
                  HeatShield
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium -mt-1 tracking-wider uppercase">
                  Nagpur Pilot
                </span>
              </div>
            )}
          </Link>

          {/* Collapse button on Desktop */}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          {/* Close button on Mobile */}
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Status indicator */}
        {!collapsed && (
          <div className="px-4 py-2.5 mx-3 my-2 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/60 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">Nagpur Live Feed</span>
            </div>
            <span className="text-[10px] uppercase font-bold text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-900/60 px-1.5 py-0.5 rounded">
              39°C / H.I 43
            </span>
          </div>
        )}

        {/* Navigation Tabs */}
        <nav className="flex-1 px-3 py-3 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = isActive(item.to)
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                  active
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/25'
                    : item.highlight
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/20'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                }`}
                title={collapsed ? item.label : undefined}
              >
                <Icon className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${active ? 'text-white' : ''}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}

                {/* Badge if any */}
                {!collapsed && item.badge && (
                  <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/20 text-white">
                    {item.badge}
                  </span>
                )}
                {!collapsed && item.isNew && !active && (
                  <span className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500 text-white uppercase tracking-wider">
                    NEW
                  </span>
                )}

                {/* Tooltip in collapsed state */}
                {collapsed && (
                  <div className="absolute left-full ml-3 px-2.5 py-1 bg-slate-900 text-white text-xs font-semibold rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 transition whitespace-nowrap z-50">
                    {item.label}
                  </div>
                )}
              </Link>
            )
          })}
        </nav>

        {/* Quick Simulation & Demo Utilities */}
        {!collapsed && (
          <div className="px-4 py-3 mx-3 my-2 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-orange-500" />
                Heatwave Mode
              </span>
              <button
                onClick={toggleHeatwave}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  heatwaveSimulated ? 'bg-red-600' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    heatwaveSimulated ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {heatwaveSimulated ? 'Simulating 45°C extreme heatwave' : 'Standard seasonal weather'}
            </p>
          </div>
        )}

        {/* Bottom Role & Settings Area */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          {/* Role Switcher */}
          {!collapsed ? (
            <div className="flex items-center justify-between p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium">
              <span className="text-slate-500 dark:text-slate-400">Viewing as:</span>
              <button
                onClick={() => switchDemoRole(role === 'authority' ? 'citizen' : 'authority')}
                className="font-bold text-orange-600 dark:text-orange-400 hover:underline capitalize"
              >
                {role} mode ↗
              </button>
            </div>
          ) : (
            <button
              onClick={() => switchDemoRole(role === 'authority' ? 'citizen' : 'authority')}
              className="w-full flex items-center justify-center p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-orange-500"
              title={`Switch role (currently ${role})`}
            >
              <ShieldAlert className="w-5 h-5" />
            </button>
          )}

          {/* Language & Theme Controls */}
          <div className={`flex items-center ${collapsed ? 'flex-col gap-2' : 'justify-between'}`}>
            <select
              aria-label="Language selector"
              value={i18n.language}
              onChange={(e) => i18n.changeLanguage(e.target.value)}
              className="text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-2 py-1.5 focus:outline-none"
            >
              <option value="en">EN</option>
              <option value="hi">हिंदी</option>
              <option value="mr">मराठी</option>
            </select>

            <button
              onClick={toggleDarkMode}
              aria-label="Toggle dark/light theme"
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-400"
              title="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import { Crosshair, Droplets, Flame, HeartHandshake, Search, ShieldAlert, Users } from 'lucide-react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import type { CommunityReport, RiskMapResponse, ZoneRisk } from '../types'
import { AlertMockupModal } from '../components/AlertMockupModal'
import { ExplainPanel } from '../components/ExplainPanel'
import { HeatMap } from '../components/HeatMap'
import { ReportModal } from '../components/ReportModal'
import { StatusBadge } from '../components/StatusBadge'
import { TimeSlider } from '../components/TimeSlider'

export function CitizenHome() {
  const { t } = useTranslation()
  const { hoursOffset, refreshTick } = useApp()

  const [data, setData] = useState<RiskMapResponse | null>(null)
  const [reports, setReports] = useState<CommunityReport[]>([])
  const [selectedZone, setSelectedZone] = useState<ZoneRisk | null>(null)
  const [search, setSearch] = useState('')
  const [alertZoneId, setAlertZoneId] = useState<string | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    Promise.all([api.getRiskMap(hoursOffset), api.getReports()])
      .then(([rm, rep]) => {
        setData(rm)
        setReports(rep.reports)
        setSelectedZone((prev) => {
          if (prev) {
            return rm.zones.find((z) => z.id === prev.id) || rm.zones[0]
          }
          // Default to hottest zone
          const scored = rm.zones.filter((z) => z.risk_score !== null)
          scored.sort((a, b) => (b.risk_score ?? 0) - (a.risk_score ?? 0))
          return scored[0] || rm.zones[0]
        })
        setError(null)
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load data'))
      .finally(() => setLoading(false))
  }, [hoursOffset, refreshTick])

  const filteredZones = useMemo(() => {
    if (!data || !search.trim()) return []
    const q = search.toLowerCase()
    return data.zones.filter(
      (z) => z.name.toLowerCase().includes(q) || z.zone_code.toLowerCase().includes(q)
    )
  }, [data, search])

  const findMyArea = () => {
    if (!data || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        const nearest = data.zones.reduce((best, z) => {
          const dBest = Math.hypot(best.centroid_lat - latitude, best.centroid_lon - longitude)
          const dCur = Math.hypot(z.centroid_lat - latitude, z.centroid_lon - longitude)
          return dCur < dBest ? z : best
        }, data.zones[0])
        setSelectedZone(nearest)
      },
      () => {
        // If geolocation denied, pick Sitabuldi Core
        const fallback = data.zones.find((z) => z.id === 'NGP-10') || data.zones[0]
        setSelectedZone(fallback)
      }
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-orange-950/80 text-white p-6 sm:p-8 border border-slate-800 shadow-xl"
      >
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/20 border border-orange-500/30 text-orange-300 text-xs font-semibold">
            <Flame className="w-3.5 h-3.5" />
            Nagpur Heat Intelligence • Provisional Decision Support
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            {t('hero.headline')}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{t('hero.subhead')}</p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('hero.searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-800/90 border border-slate-700 text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            {filteredZones.length > 0 && (
              <div className="absolute left-0 right-0 mt-1 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl z-30 max-h-56 overflow-y-auto">
                {filteredZones.map((z) => (
                  <button
                    key={z.id}
                    onClick={() => {
                      setSelectedZone(z)
                      setSearch('')
                    }}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-slate-800 flex items-center justify-between"
                  >
                    <span>
                      <strong>{z.zone_code}</strong> — {z.name}
                    </span>
                    <span className="text-xs text-orange-400">{z.risk_level}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={findMyArea}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-950 font-semibold text-sm hover:bg-slate-100 transition"
          >
            <Crosshair className="w-4 h-4 text-orange-600" />
            {t('hero.findMyArea')}
          </button>

          <button
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm transition"
          >
            <ShieldAlert className="w-4 h-4" />
            {t('hero.reportIssue')}
          </button>
        </div>
      </motion.section>

      {/* Impact Strip */}
      {data ? (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-1">
              <Users className="w-4 h-4 text-red-500" />
              <StatusBadge status={data.zones[0]?.status || 'SAMPLE'} />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold">
              {data.impact_summary.exposed_population_high_risk.toLocaleString()}
            </div>
            <div className="text-xs text-slate-500 mt-1">{t('impact.exposed')}</div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-1">
              <HeartHandshake className="w-4 h-4 text-orange-500" />
              <StatusBadge status={data.zones[0]?.status || 'SAMPLE'} />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold">
              {data.impact_summary.vulnerable_groups_count.toLocaleString()}
            </div>
            <div className="text-xs text-slate-500 mt-1">{t('impact.vulnerable')}</div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-1">
              <Droplets className="w-4 h-4 text-cyan-500" />
              <StatusBadge status="SAMPLE" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold">
              {data.impact_summary.mapped_cooling_water_points}
            </div>
            <div className="text-xs text-slate-500 mt-1">{t('impact.facilities')}</div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-1">
              <ShieldAlert className="w-4 h-4 text-slate-400" />
              <StatusBadge status="SAMPLE" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold">
              {data.impact_summary.insufficient_data_zones} / {data.impact_summary.total_zones}
            </div>
            <div className="text-xs text-slate-500 mt-1">{t('impact.insufficient')}</div>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-sm">
          {error}
        </div>
      )}

      {/* Time Slider */}
      <TimeSlider />

      {/* Main Map + Explain Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          {loading && !data ? (
            <div className="h-[480px] rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ) : (
            data && (
              <HeatMap
                zones={data.zones}
                facilities={data.facilities}
                reports={reports}
                selectedZoneId={selectedZone?.id || null}
                onSelectZone={setSelectedZone}
              />
            )
          )}
        </div>

        <div className="lg:col-span-5">
          {selectedZone ? (
            <ExplainPanel zone={selectedZone} onOpenAlert={(id) => setAlertZoneId(id)} />
          ) : (
            <div className="h-96 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          )}
        </div>
      </div>

      {/* Citizen Heat Safety Tips */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-bold text-base mb-3">{t('tips.title')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          {(['t1', 't2', 't3', 't4'] as const).map((k, idx) => (
            <div key={k} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-bold text-orange-500">0{idx + 1}</span>
              <p className="mt-1 text-slate-700 dark:text-slate-300">{t(`tips.${k}`)}</p>
            </div>
          ))}
        </div>
      </section>

      <AlertMockupModal zoneId={alertZoneId} onClose={() => setAlertZoneId(null)} />
      {data && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          zones={data.zones}
          defaultZoneId={selectedZone?.id}
        />
      )}
    </div>
  )
}

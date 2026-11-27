import { useEffect, useState } from 'react'
import { RefreshCw, Database, BookOpen } from 'lucide-react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import type { DataSourceHealth } from '../types'
import { StatusBadge } from '../components/StatusBadge'

export function SourcesPage() {
  const { role, switchDemoRole } = useApp()
  const [sources, setSources] = useState<DataSourceHealth[]>([])
  const [syncing, setSyncing] = useState<string | null>(null)

  const load = () => {
    api.getSourcesHealth().then((res) => setSources(res.sources))
  }

  useEffect(() => {
    load()
  }, [])

  const triggerSync = async (cat: string) => {
    const mapCat: Record<string, 'weather' | 'population' | 'satellite' | 'facilities'> = {
      weather: 'weather',
      population: 'population',
      satellite: 'satellite',
      facilities: 'facilities',
    }
    const target = mapCat[cat]
    if (!target) return
    setSyncing(cat)
    try {
      if (role === 'citizen') await switchDemoRole('authority')
      await api.triggerIngest(target)
      load()
    } finally {
      setSyncing(null)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-8">
      <section className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <Database className="w-6 h-6 text-orange-500" />
              Data Health & Provider Fallback Registry
            </h1>
            <p className="text-sm text-slate-500">
              Fallback chain: <strong>LIVE → CACHED → SAMPLE</strong>. A single provider outage never crashes the map.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sources.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm">{s.name}</div>
                  <div className="text-xs text-slate-500">{s.provider}</div>
                </div>
                <StatusBadge status={s.status} />
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-0.5">
                <div>Last sync: {s.last_sync_at ? new Date(s.last_sync_at).toLocaleString() : 'Never'}</div>
                <div>Retries: {s.retry_count} {s.last_error ? `• Error: ${s.last_error}` : ''}</div>
                {s.attribution && <div className="text-[11px] text-slate-500">{s.attribution}</div>}
              </div>
              <button
                onClick={() => triggerSync(s.category)}
                disabled={syncing === s.category}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing === s.category ? 'animate-spin' : ''}`} />
                Sync {s.category}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-orange-500" />
          Methodology & Scientific Limitations
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <div className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white">Provisional Risk Formula</h3>
            <p>
              Each zone is scored 0–100 across three pillars: <strong>Hazard (H)</strong> (air temp, heat index,
              Landsat C2 L2 LST), <strong>Exposure (E)</strong> (WorldPop total population & density), and{' '}
              <strong>Vulnerability (V)</strong> (age 0–5 + 65+ share, Sentinel-2 NDVI deficit, and distance to
              nearest mapped hospital, park, or drinking water point).
            </p>
            <p className="font-mono text-xs bg-slate-100 dark:bg-slate-800 p-2.5 rounded-lg">
              R = 0.50·H + 0.30·E + 0.20·V (Provisional, not validated)
              <br />
              Levels: Low (&lt;25), Moderate (25–49), High (50–74), Very High (≥75)
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-white">Important Caveats</h3>
            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
              <li>
                <strong>Missing data = "Insufficient data"</strong>: We never zero-fill missing satellite or
                population inputs (demonstrated in zones NGP-23 and NGP-24).
              </li>
              <li>
                <strong>LST ≠ air temperature</strong>: Satellite Land Surface Temperature measures roof/pavement
                radiance, which can exceed shaded ambient air temperature.
              </li>
              <li>
                <strong>Population</strong>: Modelled WorldPop estimate for the stated year (2020), not a live census.
              </li>
              <li>
                <strong>OSM absence ≠ real absence</strong>: Unmapped water points or parks may exist on the ground.
              </li>
              <li>
                <strong>Pilot boundaries</strong>: The 24 grid zones are an analysis grid clipped to Nagpur, not
                official NMC ward boundaries.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  )
}

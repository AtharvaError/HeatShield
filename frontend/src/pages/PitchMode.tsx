import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Flame, Pause, Play, RotateCcw } from 'lucide-react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import type { AlertPreview, DataSourceHealth, RiskMapResponse, SimulationResult } from '../types'
import { StatusBadge } from '../components/StatusBadge'

const STEPS = [
  {
    id: 'problem',
    title: '1. The Nagpur Urban Heat Challenge',
    subtitle: 'SDG 3 (Health) • SDG 11 (Cities) • SDG 13 (Climate)',
    narration:
      'During peak Vidarbha summers, Nagpur crosses 45°C+ air temperatures. Dense old-city wards experience intense Urban Heat Island effects, putting elderly residents, infants, and outdoor workers at disproportionate risk.',
  },
  {
    id: 'map',
    title: '2. Live Multi-Layer Heat Map',
    subtitle: 'Air Temp + Landsat LST + Sentinel-2 NDVI + WorldPop',
    narration:
      'Within 10 seconds, authorities and citizens see which of Nagpur’s 24 pilot analysis zones face the highest provisional heat risk, backed by explicit LIVE / CACHED / SAMPLE badges.',
  },
  {
    id: 'worst',
    title: '3. Hotspot Spotlight: Itwari & Gandhibagh',
    subtitle: 'Highest Surface Heat + Lowest Green Cover',
    narration:
      'Itwari Market (NGP-16) and Gandhibagh (NGP-15) combine 47°C+ satellite surface temperatures with <0.08 NDVI tree cover and dense populations.',
  },
  {
    id: 'explain',
    title: '4. Explainable Risk: "Why This Zone?"',
    subtitle: 'Transparent H / E / V Breakdown — Never Zero-Filled',
    narration:
      'Every score is decomposed into Hazard (50%), Exposure (30%), and Vulnerability (20%). Missing inputs (like NGP-23) are honestly flagged as "Insufficient data".',
  },
  {
    id: 'simulate',
    title: '5. What-If Intervention Simulator',
    subtitle: 'Scenario Estimate for Urban Planners',
    narration:
      'Authorities test +15% tree cover, 1 cooling centre, and 3 water points — seeing an immediate estimated drop in the provisional prioritisation score.',
  },
  {
    id: 'alerts',
    title: '6. Multilingual Citizen Alert Preview',
    subtitle: 'English • हिंदी • मराठी (WhatsApp/SMS Mockup)',
    narration:
      'When a zone crosses High/Very High thresholds, localized advisories direct citizens to the nearest NMC drinking water piao or cooling shelter — always deferring to official IMD warnings.',
  },
  {
    id: 'health',
    title: '7. Resilient Data Health & Fallbacks',
    subtitle: 'LIVE → CACHED → SAMPLE Fallback Chain',
    narration:
      'IMD, Open-Meteo, WorldPop v3, OSM Overpass, and GEE Sentinel-2/Landsat run behind resilient adapters. Even if an upstream API fails, HeatShield never crashes.',
  },
  {
    id: 'impact',
    title: '8. Impact & Citywide Roadmap',
    subtitle: 'From 24 Pilot Zones to All Nagpur NMC Wards',
    narration:
      'Next: plug in official Nagpur Municipal Corporation ward boundaries, live IMD station keys, and automated ward-officer WhatsApp dispatch.',
  },
]

export function PitchMode() {
  const { heatwaveSimulated, toggleHeatwave, resetDemo, refreshTick } = useApp()
  const [stepIdx, setStepIdx] = useState(0)
  const [autoPlay, setAutoPlay] = useState(true)
  const [riskMap, setRiskMap] = useState<RiskMapResponse | null>(null)
  const [sim, setSim] = useState<SimulationResult | null>(null)
  const [alert, setAlert] = useState<AlertPreview | null>(null)
  const [sources, setSources] = useState<DataSourceHealth[]>([])

  useEffect(() => {
    api.getRiskMap(0).then(setRiskMap)
    api
      .simulate({
        zone_id: 'NGP-16',
        add_tree_cover_pct: 15,
        add_cooling_centers: 1,
        add_water_points: 3,
        add_shade_structures: 2,
      })
      .then(setSim)
    api.getAlertPreview('NGP-16', 'mr').then(setAlert)
    api.getSourcesHealth().then((r) => setSources(r.sources))
  }, [refreshTick])

  useEffect(() => {
    if (!autoPlay) return
    const id = window.setInterval(() => {
      setStepIdx((i) => (i + 1) % STEPS.length)
    }, 11000)
    return () => window.clearInterval(id)
  }, [autoPlay])

  const step = STEPS[stepIdx]
  const hottest = riskMap?.zones
    .filter((z) => z.risk_score !== null)
    .sort((a, b) => (b.risk_score ?? 0) - (a.risk_score ?? 0))[0]

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-500 text-xs font-bold uppercase tracking-wider">
            90-Second Guided Pitch Mode
          </span>
          <span className="text-xs text-slate-500">
            Step {stepIdx + 1} / {STEPS.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={toggleHeatwave}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              heatwaveSimulated
                ? 'bg-red-600 text-white'
                : 'bg-orange-500/15 text-orange-500 border border-orange-500/30'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            {heatwaveSimulated ? 'Heatwave Active (+4.5°C)' : 'Simulate Heatwave (+4.5°C)'}
          </button>

          <button
            onClick={resetDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo
          </button>

          <button
            onClick={() => setAutoPlay((a) => !a)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
          >
            {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoPlay ? 'Pause Tour' : 'Auto-Play'}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="grid grid-cols-8 gap-1.5">
        {STEPS.map((s, idx) => (
          <button
            key={s.id}
            onClick={() => {
              setAutoPlay(false)
              setStepIdx(idx)
            }}
            className={`h-2 rounded-full transition ${
              idx === stepIdx
                ? 'bg-orange-500'
                : idx < stepIdx
                ? 'bg-orange-500/40'
                : 'bg-slate-200 dark:bg-slate-800'
            }`}
            aria-label={`Jump to ${s.title}`}
          />
        ))}
      </div>

      {/* Spotlight Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl space-y-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-orange-500">{step.subtitle}</div>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">{step.title}</h1>
          <p className="text-base text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">{step.narration}</p>
        </div>

        {/* Live Data Spotlight per step */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-5">
          {step.id === 'problem' && riskMap && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-3xl font-extrabold text-red-500">
                  {riskMap.impact_summary.exposed_population_high_risk.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500">Exposed in High/Very High Zones</div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-orange-500">
                  {riskMap.impact_summary.vulnerable_groups_count.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500">Children (0-5) & Elderly (65+)</div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-cyan-500">
                  {riskMap.impact_summary.mapped_cooling_water_points}
                </div>
                <div className="text-xs text-slate-500">Mapped Cooling / Water Points</div>
              </div>
            </div>
          )}

          {(step.id === 'map' || step.id === 'worst' || step.id === 'explain') && hottest && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-lg">
                  {hottest.zone_code} — {hottest.name}
                </div>
                <StatusBadge status={hottest.status} />
              </div>
              <div className="text-sm">
                Provisional Risk: <strong className="text-red-500">{hottest.risk_score} ({hottest.risk_level})</strong> •
                LST: <strong>{hottest.lst_celsius}°C</strong> • NDVI: <strong>{hottest.ndvi_mean}</strong>
              </div>
              <p className="text-xs text-slate-500">{hottest.explanation_summary}</p>
            </div>
          )}

          {step.id === 'simulate' && sim && (
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <div className="text-xs text-slate-500">Scenario: +15% trees, +1 cooling centre, +3 water points</div>
                <div className="text-lg font-bold mt-1">
                  {sim.baseline.risk_score} → <span className="text-emerald-500">{sim.simulated.risk_score}</span> (
                  {sim.delta_risk_score} pts)
                </div>
              </div>
              <span className="text-xs text-amber-500 font-semibold">{sim.disclaimer}</span>
            </div>
          )}

          {step.id === 'alerts' && alert && (
            <div className="text-xs whitespace-pre-line font-mono bg-[#0b141a] text-emerald-300 p-4 rounded-xl">
              {alert.message}
            </div>
          )}

          {step.id === 'health' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {sources.map((s) => (
                <div key={s.id} className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-900">
                  <span className="font-semibold">{s.name}</span>
                  <StatusBadge status={s.status} />
                </div>
              ))}
            </div>
          )}

          {step.id === 'impact' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm">Ready to explore live? Open the interactive Citizen Map or Authority Centre.</div>
              <div className="flex gap-2">
                <Link to="/" className="px-3 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold">
                  Open Citizen Map
                </Link>
                <Link to="/authority" className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold">
                  Open Authority Centre
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Prev / Next */}
        <div className="flex items-center justify-between pt-2">
          <button
            onClick={() => {
              setAutoPlay(false)
              setStepIdx((i) => (i - 1 + STEPS.length) % STEPS.length)
            }}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          <button
            onClick={() => {
              setAutoPlay(false)
              setStepIdx((i) => (i + 1) % STEPS.length)
            }}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

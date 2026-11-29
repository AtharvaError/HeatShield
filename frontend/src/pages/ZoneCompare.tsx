import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Scale,
  ArrowRight,
  TrendingUp,
  Sparkles,
  Thermometer,
  Trees,
  Users,
  Droplets,
  Building
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from 'recharts'
import { api } from '../api/client'
import type { ZoneRisk } from '../types'
import { RiskBadge, StatusBadge } from '../components/StatusBadge'

export function ZoneCompare() {
  const [zones, setZones] = useState<ZoneRisk[]>([])
  const [zone1Id, setZone1Id] = useState<string>('NGP-01')
  const [zone2Id, setZone2Id] = useState<string>('NGP-08')
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        const res = await api.getRiskMap(0)
        setZones(res.zones)
        if (res.zones.length >= 2) {
          setZone1Id(res.zones[0].id)
          setZone2Id(res.zones[1].id)
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load zones')
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const z1 = zones.find((z) => z.id === zone1Id)
  const z2 = zones.find((z) => z.id === zone2Id)

  const radarData = [
    {
      subject: 'Hazard',
      [zone1Id]: z1?.hazard_score ?? 0,
      [zone2Id]: z2?.hazard_score ?? 0,
      fullMark: 100
    },
    {
      subject: 'Exposure',
      [zone1Id]: z1?.exposure_score ?? 0,
      [zone2Id]: z2?.exposure_score ?? 0,
      fullMark: 100
    },
    {
      subject: 'Vulnerability',
      [zone1Id]: z1?.vulnerability_score ?? 0,
      [zone2Id]: z2?.vulnerability_score ?? 0,
      fullMark: 100
    },
    {
      subject: 'Overall Risk',
      [zone1Id]: z1?.risk_score ?? 0,
      [zone2Id]: z2?.risk_score ?? 0,
      fullMark: 100
    }
  ]

  const barComparisonData = [
    {
      metric: 'Hazard',
      [zone1Id]: z1?.hazard_score ?? 0,
      [zone2Id]: z2?.hazard_score ?? 0
    },
    {
      metric: 'Exposure',
      [zone1Id]: z1?.exposure_score ?? 0,
      [zone2Id]: z2?.exposure_score ?? 0
    },
    {
      metric: 'Vulnerability',
      [zone1Id]: z1?.vulnerability_score ?? 0,
      [zone2Id]: z2?.vulnerability_score ?? 0
    },
    {
      metric: 'Risk Score',
      [zone1Id]: z1?.risk_score ?? 0,
      [zone2Id]: z2?.risk_score ?? 0
    }
  ]

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2.5 text-orange-600 dark:text-orange-400 font-bold text-xs uppercase tracking-wider">
          <Scale className="w-4 h-4" />
          Cross-Ward Decision Intelligence
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-slate-900 dark:text-white">
          Zone Heat Vulnerability Comparison
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
          Directly compare heat hazard, population vulnerability, tree canopy deficit, and cooling resource deficits between any two Nagpur pilot zones to prioritize resource allocation.
        </p>
      </div>

      {/* Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Zone A (Primary Analysis)
          </label>
          <select
            value={zone1Id}
            onChange={(e) => setZone1Id(e.target.value)}
            className="w-full text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:ring-2 focus:ring-orange-500"
          >
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.id}: {z.name} ({z.risk_level})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Zone B (Benchmark Comparison)
          </label>
          <select
            value={zone2Id}
            onChange={(e) => setZone2Id(e.target.value)}
            className="w-full text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:ring-2 focus:ring-orange-500"
          >
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.id}: {z.name} ({z.risk_level})
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500 animate-pulse">
          Loading comparative analytics...
        </div>
      ) : error ? (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 text-red-600 rounded-xl text-sm">{error}</div>
      ) : (
        <>
          {/* Side-by-side KPI Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Zone 1 Card */}
            {z1 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-400">
                        {z1.id}
                      </span>
                      <StatusBadge status={z1.status} />
                    </div>
                    <h2 className="text-xl font-bold mt-1 text-slate-900 dark:text-white">{z1.name}</h2>
                  </div>
                  <RiskBadge level={z1.risk_level} />
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-semibold text-slate-500">Hazard</span>
                    <div className="text-xl font-black text-red-500">{z1.hazard_score?.toFixed(1) ?? 'N/A'}</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-semibold text-slate-500">Exposure</span>
                    <div className="text-xl font-black text-amber-500">{z1.exposure_score?.toFixed(1) ?? 'N/A'}</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-semibold text-slate-500">Vulnerability</span>
                    <div className="text-xl font-black text-indigo-500">{z1.vulnerability_score?.toFixed(1) ?? 'N/A'}</div>
                  </div>
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <Thermometer className="w-4 h-4 text-red-500" />
                    <span>LST: <strong>{z1.lst_celsius ? `${z1.lst_celsius.toFixed(1)}°C` : 'N/A'}</strong></span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <Trees className="w-4 h-4 text-emerald-500" />
                    <span>NDVI: <strong>{z1.ndvi_mean ? z1.ndvi_mean.toFixed(2) : 'N/A'}</strong></span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <Users className="w-4 h-4 text-blue-500" />
                    <span>Pop: <strong>{z1.total_population?.toLocaleString() ?? 'N/A'}</strong></span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <Building className="w-4 h-4 text-purple-500" />
                    <span>Area: <strong>{z1.area_km2.toFixed(1)} km²</strong></span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl">
                  {z1.explanation_summary || 'No explanation available.'}
                </p>

                <Link
                  to={`/zone/${z1.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline"
                >
                  View Full Zone Profile <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {/* Zone 2 Card */}
            {z2 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400">
                        {z2.id}
                      </span>
                      <StatusBadge status={z2.status} />
                    </div>
                    <h2 className="text-xl font-bold mt-1 text-slate-900 dark:text-white">{z2.name}</h2>
                  </div>
                  <RiskBadge level={z2.risk_level} />
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-semibold text-slate-500">Hazard</span>
                    <div className="text-xl font-black text-red-500">{z2.hazard_score?.toFixed(1) ?? 'N/A'}</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-semibold text-slate-500">Exposure</span>
                    <div className="text-xl font-black text-amber-500">{z2.exposure_score?.toFixed(1) ?? 'N/A'}</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-semibold text-slate-500">Vulnerability</span>
                    <div className="text-xl font-black text-indigo-500">{z2.vulnerability_score?.toFixed(1) ?? 'N/A'}</div>
                  </div>
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <Thermometer className="w-4 h-4 text-red-500" />
                    <span>LST: <strong>{z2.lst_celsius ? `${z2.lst_celsius.toFixed(1)}°C` : 'N/A'}</strong></span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <Trees className="w-4 h-4 text-emerald-500" />
                    <span>NDVI: <strong>{z2.ndvi_mean ? z2.ndvi_mean.toFixed(2) : 'N/A'}</strong></span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <Users className="w-4 h-4 text-blue-500" />
                    <span>Pop: <strong>{z2.total_population?.toLocaleString() ?? 'N/A'}</strong></span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <Building className="w-4 h-4 text-purple-500" />
                    <span>Area: <strong>{z2.area_km2.toFixed(1)} km²</strong></span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl">
                  {z2.explanation_summary || 'No explanation available.'}
                </p>

                <Link
                  to={`/zone/${z2.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline"
                >
                  View Full Zone Profile <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>

          {/* Comparative Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Radar Comparison */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-orange-500" />
                H / E / V Index Overlay
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Normalized scales (0-100). Larger polygons indicate higher heat stress and deficit.
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#64748b" strokeOpacity={0.25} />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#64748b" strokeOpacity={0.2} />
                    <Radar
                      name={`${zone1Id} (${z1?.name || ''})`}
                      dataKey={zone1Id}
                      stroke="#f97316"
                      fill="#f97316"
                      fillOpacity={0.4}
                    />
                    <Radar
                      name={`${zone2Id} (${z2?.name || ''})`}
                      dataKey={zone2Id}
                      stroke="#3b82f6"
                      fill="#3b82f6"
                      fillOpacity={0.4}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Bar Comparison */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-orange-500" />
                Component Scores Side-by-Side
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Provisional formulation: R = 0.50H + 0.30E + 0.20V
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barComparisonData}>
                    <XAxis dataKey="metric" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                    <Bar dataKey={zone1Id} name={`${zone1Id} (${z1?.name || ''})`} fill="#f97316" radius={[6, 6, 0, 0]} />
                    <Bar dataKey={zone2Id} name={`${zone2Id} (${z2?.name || ''})`} fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

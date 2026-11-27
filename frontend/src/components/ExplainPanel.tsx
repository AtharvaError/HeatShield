import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  LineChart,
  Line,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertTriangle, Bell, ExternalLink, Info, ShieldCheck } from 'lucide-react'
import { api } from '../api/client'
import type { ForecastPoint, ZoneRisk } from '../types'
import { RiskBadge, StatusBadge } from './StatusBadge'

interface ExplainPanelProps {
  zone: ZoneRisk
  onOpenAlert?: (zoneId: string) => void
}

export function ExplainPanel({ zone, onOpenAlert }: ExplainPanelProps) {
  const [forecast, setForecast] = useState<ForecastPoint[]>([])

  useEffect(() => {
    api
      .getForecast(zone.id)
      .then((res) => setForecast(res.series.slice(-24)))
      .catch(() => setForecast([]))
  }, [zone.id])

  const radarData = [
    { metric: 'Hazard (50%)', value: zone.hazard_score ?? 0 },
    { metric: 'Exposure (30%)', value: zone.exposure_score ?? 0 },
    { metric: 'Vulnerability (20%)', value: zone.vulnerability_score ?? 0 },
  ]

  const dists = zone.factor_contributions?.nearest_facilities_km || {}

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
              {zone.zone_code}
            </span>
            <StatusBadge status={zone.status} />
            <RiskBadge level={zone.risk_level} />
          </div>
          <h3 className="text-lg font-bold mt-1">{zone.name}</h3>
          <p className="text-[11px] text-slate-500">{zone.boundary_disclaimer}</p>
        </div>

        <div className="text-right">
          <div className="text-3xl font-extrabold tracking-tight text-orange-600 dark:text-orange-400">
            {zone.risk_score !== null ? zone.risk_score.toFixed(1) : '—'}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500">
            {zone.provisional_label}
          </div>
        </div>
      </div>

      {/* Why this zone? */}
      <div className="rounded-xl bg-orange-500/10 border border-orange-500/25 p-3">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-300 mb-1">
          <Info className="w-3.5 h-3.5" />
          Why this zone?
        </div>
        <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
          {zone.explanation_summary}
        </p>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
          <div className="text-[11px] text-slate-500">Air Temp</div>
          <div className="font-bold text-base">
            {zone.air_temp_c !== null ? `${zone.air_temp_c}°C` : 'N/A'}
          </div>
        </div>
        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
          <div className="text-[11px] text-slate-500">Surface (LST)</div>
          <div className="font-bold text-base">
            {zone.lst_celsius !== null ? `${zone.lst_celsius}°C` : 'N/A'}
          </div>
        </div>
        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
          <div className="text-[11px] text-slate-500">Green (NDVI)</div>
          <div className="font-bold text-base">
            {zone.ndvi_mean !== null ? zone.ndvi_mean.toFixed(2) : 'N/A'}
          </div>
        </div>
        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
          <div className="text-[11px] text-slate-500">Population (est.)</div>
          <div className="font-bold text-base">
            {zone.total_population !== null ? zone.total_population.toLocaleString() : 'N/A'}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-slate-500">
        Note: LST is land surface temperature (not street-level air temp). Population is a modelled estimate for {zone.data_year}.
      </p>

      {/* Radar + Sparkline */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="h-44 rounded-xl border border-slate-200 dark:border-slate-800 p-2">
          <div className="text-[11px] font-semibold text-slate-500 mb-1">H / E / V Breakdown</div>
          <ResponsiveContainer width="100%" height="88%">
            <RadarChart data={radarData}>
              <PolarGrid stroke="#475569" strokeOpacity={0.3} />
              <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <Radar dataKey="value" stroke="#ea580c" fill="#ea580c" fillOpacity={0.4} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="h-44 rounded-xl border border-slate-200 dark:border-slate-800 p-2">
          <div className="text-[11px] font-semibold text-slate-500 mb-1">Temp Trend (Past & +72h)</div>
          <ResponsiveContainer width="100%" height="88%">
            <LineChart data={forecast}>
              <XAxis dataKey="observed_at" hide />
              <YAxis domain={['auto', 'auto']} width={28} tick={{ fontSize: 10 }} />
              <Tooltip
                labelFormatter={(l) => new Date(String(l)).toLocaleString()}
                formatter={(v) => [`${v}°C`, 'Air Temp']}
              />
              <Line type="monotone" dataKey="air_temp_c" stroke="#f97316" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Confidence & Nearest facilities */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-t border-slate-200 dark:border-slate-800 pt-3">
        <div className="flex items-center gap-1.5">
          {zone.confidence_label === 'Low' ? (
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          )}
          <span>
            Confidence: <strong>{zone.confidence_label}</strong> ({Math.round(zone.data_completeness * 100)}% complete)
          </span>
        </div>
        <div className="text-slate-500">
          Water: {dists.drinking_water !== undefined && dists.drinking_water !== null ? `${dists.drinking_water} km` : 'Unmapped'} •
          Park: {dists.park !== undefined && dists.park !== null ? `${dists.park} km` : 'Unmapped'}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Link
          to={`/zone/${zone.id}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
        >
          Full Zone Profile
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
        {onOpenAlert && (
          <button
            onClick={() => onOpenAlert(zone.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-orange-500/40 text-orange-600 dark:text-orange-300 hover:bg-orange-500/10"
          >
            <Bell className="w-3.5 h-3.5" />
            Preview Citizen Alert
          </button>
        )}
      </div>

      <div className="text-[11px] text-slate-500 border-t border-slate-200 dark:border-slate-800 pt-2">
        Source: {zone.provider} • Observed: {new Date(zone.observed_at).toLocaleString()} • Year: {zone.data_year}
      </div>
    </div>
  )
}

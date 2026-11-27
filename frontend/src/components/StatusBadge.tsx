import type { DataStatus, RiskLevel } from '../types'

export function StatusBadge({ status }: { status: DataStatus }) {
  const styles: Record<DataStatus, string> = {
    LIVE: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    CACHED: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    SAMPLE: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    ERROR: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded-full border ${styles[status] || styles.SAMPLE}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          status === 'LIVE'
            ? 'bg-emerald-400 animate-pulse'
            : status === 'ERROR'
            ? 'bg-rose-400'
            : status === 'CACHED'
            ? 'bg-amber-400'
            : 'bg-sky-400'
        }`}
      />
      {status}
    </span>
  )
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  const styles: Record<RiskLevel, string> = {
    Low: 'bg-teal-500/15 text-teal-600 dark:text-teal-300 border-teal-500/30',
    Moderate: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
    High: 'bg-orange-500/15 text-orange-600 dark:text-orange-300 border-orange-500/30',
    'Very High': 'bg-red-600/20 text-red-600 dark:text-red-300 border-red-500/40',
    'Insufficient data': 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
  }
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-bold rounded-full border ${styles[level]}`}
    >
      {level}
    </span>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Download, FileText, Plus, ShieldCheck, Sliders } from 'lucide-react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import type {
  AuditLogItem,
  CommunityReport,
  Intervention,
  RiskMapResponse,
  SimulationResult,
  ZoneRisk,
} from '../types'
import { RiskBadge, StatusBadge } from '../components/StatusBadge'

export function AuthorityCenter() {
  const { role, switchDemoRole, refreshTick, triggerRefresh } = useApp()

  const [riskMap, setRiskMap] = useState<RiskMapResponse | null>(null)
  const [reports, setReports] = useState<CommunityReport[]>([])
  const [interventions, setInterventions] = useState<Intervention[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([])

  const [levelFilter, setLevelFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [missingOnly, setMissingOnly] = useState(false)

  // What-If Simulator
  const [simZoneId, setSimZoneId] = useState('NGP-16')
  const [treePct, setTreePct] = useState(10)
  const [coolingCount, setCoolingCount] = useState(1)
  const [waterCount, setWaterCount] = useState(2)
  const [shadeCount, setShadeCount] = useState(2)
  const [simResult, setSimResult] = useState<SimulationResult | null>(null)

  // New intervention form
  const [newTitle, setNewTitle] = useState('')
  const [newZone, setNewZone] = useState('NGP-16')
  const [newType, setNewType] = useState('open_cooling_centre')

  useEffect(() => {
    const loadAll = async () => {
      if (role === 'citizen') {
        await switchDemoRole('authority')
      }
      const [rm, rep, intv, logs] = await Promise.all([
        api.getRiskMap(0),
        api.getReports(),
        api.getInterventions(),
        api.getAuditLogs().catch(() => ({ count: 0, logs: [] })),
      ])
      setRiskMap(rm)
      setReports(rep.reports)
      setInterventions(intv.interventions)
      setAuditLogs(logs.logs)
    }
    loadAll()
  }, [role, refreshTick])

  useEffect(() => {
    api
      .simulate({
        zone_id: simZoneId,
        add_tree_cover_pct: treePct,
        add_cooling_centers: coolingCount,
        add_water_points: waterCount,
        add_shade_structures: shadeCount,
      })
      .then(setSimResult)
      .catch(() => setSimResult(null))
  }, [simZoneId, treePct, coolingCount, waterCount, shadeCount, refreshTick])

  const rankedZones = useMemo(() => {
    if (!riskMap) return []
    return [...riskMap.zones]
      .filter((z) => {
        if (levelFilter !== 'ALL' && z.risk_level !== levelFilter) return false
        if (statusFilter !== 'ALL' && z.status !== statusFilter) return false
        if (missingOnly && z.data_completeness === 1.0) return false
        return true
      })
      .sort((a, b) => (b.risk_score ?? -1) - (a.risk_score ?? -1))
  }, [riskMap, levelFilter, statusFilter, missingOnly])

  const exportCsv = () => {
    const headers = [
      'ZoneCode',
      'Name',
      'RiskScore_Provisional',
      'RiskLevel',
      'Hazard',
      'Exposure',
      'Vulnerability',
      'LST_C',
      'NDVI',
      'Population_Est',
      'Provider',
      'Status',
      'ObservedAt',
    ]
    const rows = rankedZones.map((z: ZoneRisk) => [
      z.zone_code,
      `"${z.name}"`,
      z.risk_score ?? 'Insufficient',
      z.risk_level,
      z.hazard_score ?? '',
      z.exposure_score ?? '',
      z.vulnerability_score ?? '',
      z.lst_celsius ?? '',
      z.ndvi_mean ?? '',
      z.total_population ?? '',
      `"${z.provider}"`,
      z.status,
      z.observed_at,
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'heatshield-nagpur-priority-zones.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleModerate = async (id: string, status: string) => {
    await api.moderateReport(id, status, `Moderated via Authority Centre (${status})`)
    triggerRefresh()
  }

  const handleCreateIntervention = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    await api.createIntervention({
      zone_id: newZone,
      action_type: newType,
      title: newTitle.trim(),
      priority_rank: interventions.length + 1,
      assigned_to: 'NMC Heat Action Cell',
    })
    setNewTitle('')
    triggerRefresh()
  }

  const handleUpdateIntervention = async (id: string, status: string) => {
    await api.updateIntervention(id, status)
    triggerRefresh()
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-orange-500" />
            Nagpur Authority Command Centre
          </h1>
          <p className="text-sm text-slate-500">
            Provisional prioritisation, what-if cooling simulation, action planner, and report moderation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700"
          >
            <FileText className="w-3.5 h-3.5" />
            Print / PDF Summary
          </button>
        </div>
      </div>

      {/* What-If Intervention Simulator */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Sliders className="w-4 h-4 text-orange-500" />
            What-If Intervention Simulator
          </h2>
          <span className="text-xs px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 font-semibold">
            Scenario estimate, not a validated outcome
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Target Zone</label>
              <select
                value={simZoneId}
                onChange={(e) => setSimZoneId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {riskMap?.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.zone_code} — {z.name} (Risk: {z.risk_score ?? 'N/A'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold flex justify-between mb-1">
                <span>+ Tree Cover (%)</span>
                <span>+{treePct}%</span>
              </label>
              <input type="range" min={0} max={30} value={treePct} onChange={(e) => setTreePct(Number(e.target.value))} className="w-full accent-emerald-500" />
            </div>

            <div>
              <label className="font-semibold flex justify-between mb-1">
                <span>+ Cooling Centres</span>
                <span>+{coolingCount}</span>
              </label>
              <input type="range" min={0} max={5} value={coolingCount} onChange={(e) => setCoolingCount(Number(e.target.value))} className="w-full accent-blue-500" />
            </div>

            <div>
              <label className="font-semibold flex justify-between mb-1">
                <span>+ Drinking Water Points</span>
                <span>+{waterCount}</span>
              </label>
              <input type="range" min={0} max={10} value={waterCount} onChange={(e) => setWaterCount(Number(e.target.value))} className="w-full accent-cyan-500" />
            </div>

            <div>
              <label className="font-semibold flex justify-between mb-1">
                <span>+ Shade Structures</span>
                <span>+{shadeCount}</span>
              </label>
              <input type="range" min={0} max={10} value={shadeCount} onChange={(e) => setShadeCount(Number(e.target.value))} className="w-full accent-orange-500" />
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200 dark:border-slate-700 space-y-2">
            {simResult ? (
              <>
                <div className="text-xs text-slate-500">{simResult.zone_name}</div>
                <div className="flex items-baseline gap-4">
                  <div>
                    <div className="text-[11px] text-slate-500">Baseline</div>
                    <div className="text-2xl font-bold">{simResult.baseline.risk_score ?? 'N/A'}</div>
                  </div>
                  <div className="text-slate-400">→</div>
                  <div>
                    <div className="text-[11px] text-slate-500">Simulated</div>
                    <div className="text-3xl font-extrabold text-emerald-500">
                      {simResult.simulated.risk_score ?? 'N/A'}
                    </div>
                  </div>
                  {simResult.delta_risk_score !== null && (
                    <div className="ml-auto text-sm font-bold text-emerald-500">
                      {simResult.delta_risk_score} pts
                    </div>
                  )}
                </div>
                <div className="text-xs text-slate-500">{simResult.disclaimer}</div>
              </>
            ) : (
              <div className="text-xs text-slate-500">Loading simulation...</div>
            )}
          </div>
        </div>
      </section>

      {/* Ranked Priority Zones Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-base">Ranked Priority Zones ({rankedZones.length})</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5"
            >
              <option value="ALL">All Levels</option>
              <option value="Very High">Very High</option>
              <option value="High">High</option>
              <option value="Moderate">Moderate</option>
              <option value="Low">Low</option>
              <option value="Insufficient data">Insufficient data</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5"
            >
              <option value="ALL">All Sources</option>
              <option value="LIVE">LIVE</option>
              <option value="CACHED">CACHED</option>
              <option value="SAMPLE">SAMPLE</option>
            </select>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} />
              Missing data only
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-2 pr-3">Zone</th>
                <th className="py-2 pr-3">Provisional Score</th>
                <th className="py-2 pr-3">Level</th>
                <th className="py-2 pr-3">H / E / V</th>
                <th className="py-2 pr-3">LST / NDVI</th>
                <th className="py-2 pr-3">Pop (est.)</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rankedZones.map((z) => (
                <tr key={z.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-2.5 pr-3 font-semibold">
                    {z.zone_code} — {z.name}
                  </td>
                  <td className="py-2.5 pr-3 font-bold text-sm">{z.risk_score ?? '—'}</td>
                  <td className="py-2.5 pr-3">
                    <RiskBadge level={z.risk_level} />
                  </td>
                  <td className="py-2.5 pr-3 font-mono">
                    {z.hazard_score ?? '—'} / {z.exposure_score ?? '—'} / {z.vulnerability_score ?? '—'}
                  </td>
                  <td className="py-2.5 pr-3">
                    {z.lst_celsius ?? 'N/A'}°C / {z.ndvi_mean ?? 'N/A'}
                  </td>
                  <td className="py-2.5 pr-3">{z.total_population?.toLocaleString() ?? 'N/A'}</td>
                  <td className="py-2.5">
                    <StatusBadge status={z.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Priority Action Planner + Moderation Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Action Planner */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="font-bold text-base">Priority Action Planner</h2>
          <form onSubmit={handleCreateIntervention} className="flex flex-wrap gap-2">
            <select
              value={newZone}
              onChange={(e) => setNewZone(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs"
            >
              {riskMap?.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.zone_code}
                </option>
              ))}
            </select>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs"
            >
              <option value="open_cooling_centre">Open Cooling Centre</option>
              <option value="water_distribution">Water Distribution</option>
              <option value="outdoor_work_advisory">Outdoor Work Advisory</option>
              <option value="school_timing_advisory">School Timing Advisory</option>
            </select>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Action title..."
              className="flex-1 min-w-[160px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          <div className="space-y-2">
            {interventions.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold">
                    [{item.zone_id}] {item.title}
                  </div>
                  <div className="text-slate-500">{item.assigned_to || 'Unassigned'}</div>
                </div>
                <select
                  value={item.status}
                  onChange={(e) => handleUpdateIntervention(item.id, e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-semibold"
                >
                  <option value="planned">Planned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
            ))}
          </div>
        </section>

        {/* Community Reports Moderation Queue */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="font-bold text-base">Community Reports Moderation ({reports.length})</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {reports.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">
                    [{r.zone_id}] {r.report_type.replace(/_/g, ' ')}
                  </span>
                  <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700">
                    {r.status}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{r.description}</p>
                <div className="flex gap-1.5">
                  {(['verified', 'resolved', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => handleModerate(r.id, st)}
                      className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 hover:bg-orange-600 hover:text-white capitalize font-medium"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Audit Log */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="font-bold text-base">Audit Trail ({auditLogs.length})</h2>
        <div className="space-y-1.5 text-xs max-h-48 overflow-y-auto">
          {auditLogs.length === 0 ? (
            <div className="text-slate-500">No audit events recorded yet.</div>
          ) : (
            auditLogs.map((l) => (
              <div key={l.id} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span>
                  <strong className="text-orange-500">{l.action}</strong> on {l.target_table} ({l.target_id}) by{' '}
                  {l.actor_role}
                </span>
                <span className="text-slate-500">{new Date(l.created_at).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}

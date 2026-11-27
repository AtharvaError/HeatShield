import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin } from 'lucide-react'
import { api } from '../api/client'
import type { CommunityReport, Facility, ZoneRisk } from '../types'
import { ExplainPanel } from '../components/ExplainPanel'
import { AlertMockupModal } from '../components/AlertMockupModal'

export function ZoneProfile() {
  const { id } = useParams<{ id: string }>()
  const [zone, setZone] = useState<ZoneRisk | null>(null)
  const [facilities, setFacilities] = useState<Facility[]>([])
  const [reports, setReports] = useState<CommunityReport[]>([])
  const [alertZoneId, setAlertZoneId] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    api.getRiskMap(0).then((rm) => {
      const found = rm.zones.find((z) => z.id === id) || null
      setZone(found)
      setFacilities(rm.facilities.filter((f) => f.zone_id === id))
    })
    api.getReports(id).then((r) => setReports(r.reports)).catch(() => setReports([]))
  }, [id])

  if (!zone) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-600 dark:text-orange-400">
        <ArrowLeft className="w-4 h-4" />
        Back to Nagpur Heat Map
      </Link>

      <ExplainPanel zone={zone} onOpenAlert={(zid) => setAlertZoneId(zid)} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <h3 className="font-bold text-sm">Mapped Facilities in {zone.name}</h3>
          <p className="text-[11px] text-slate-500">
            © OpenStreetMap contributors (ODbL). Absence in OSM does not imply absence on the ground.
          </p>
          {facilities.length === 0 ? (
            <div className="text-xs text-slate-500 py-4">No facilities mapped inside this pilot zone.</div>
          ) : (
            <ul className="space-y-2 text-xs">
              {facilities.map((f) => (
                <li key={f.id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                  <span className="flex items-center gap-2 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-cyan-500" />
                    {f.name}
                  </span>
                  <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700">
                    {f.category.replace('_', ' ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <h3 className="font-bold text-sm">Verified Community Reports ({reports.length})</h3>
          {reports.length === 0 ? (
            <div className="text-xs text-slate-500 py-4">No verified reports in this zone yet.</div>
          ) : (
            <ul className="space-y-2 text-xs">
              {reports.map((r) => (
                <li key={r.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 space-y-1">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="capitalize">{r.report_type.replace(/_/g, ' ')}</span>
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500">
                      {r.status}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{r.description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <AlertMockupModal zoneId={alertZoneId} onClose={() => setAlertZoneId(null)} />
    </div>
  )
}

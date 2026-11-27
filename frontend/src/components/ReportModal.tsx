import { useState } from 'react'
import { X, Upload, CheckCircle2 } from 'lucide-react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import type { ZoneRisk } from '../types'

interface ReportModalProps {
  open: boolean
  onClose: () => void
  zones: ZoneRisk[]
  defaultZoneId?: string
}

export function ReportModal({ open, onClose, zones, defaultZoneId }: ReportModalProps) {
  const { switchDemoRole, triggerRefresh } = useApp()
  const [zoneId, setZoneId] = useState(defaultZoneId || zones[0]?.id || 'NGP-16')
  const [reportType, setReportType] = useState('broken_water_point')
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (!localStorage.getItem('heatshield_token')) {
        await switchDemoRole('citizen')
      }
      const fd = new FormData()
      fd.append('zone_id', zoneId)
      fd.append('report_type', reportType)
      fd.append('description', description)
      if (photo) fd.append('photo', photo)
      await api.submitReport(fd)
      setDone(true)
      triggerRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base">Report Local Heat Issue</h3>
          <button onClick={onClose} aria-label="Close report modal" className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {done ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <div className="font-semibold">Report submitted (status: pending)</div>
            <p className="text-xs text-slate-500">
              Your report has entered the authority moderation queue. Personal identity is never shown on the public map.
            </p>
            <button
              onClick={() => {
                setDone(false)
                setDescription('')
                onClose()
              }}
              className="px-4 py-2 rounded-lg bg-orange-600 text-white text-xs font-semibold"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Zone</label>
              <select
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.zone_code} — {z.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Issue Type</label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="broken_water_point">Broken / Dry Water Point (Piao)</option>
                <option value="no_shade_transit">No Shade at Bus Stop / Market</option>
                <option value="extreme_indoor_heat">Extreme Indoor Heat</option>
                <option value="transformer_outage">Power / Cooling Outage</option>
                <option value="heat_exhaustion_observed">Heat Exhaustion Observed</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the location and heat issue..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Optional Photo (JPEG/PNG/WebP, max 5MB)</label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                <Upload className="w-4 h-4 text-slate-500" />
                <span>{photo ? photo.name : 'Choose photo (stored in private bucket)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            {error && <div className="text-xs text-rose-500">{error}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

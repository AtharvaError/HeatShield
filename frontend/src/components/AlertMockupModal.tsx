import { useEffect, useState } from 'react'
import { X, MessageSquare, ShieldAlert } from 'lucide-react'
import { api } from '../api/client'
import type { AlertPreview } from '../types'

interface AlertMockupModalProps {
  zoneId: string | null
  onClose: () => void
}

export function AlertMockupModal({ zoneId, onClose }: AlertMockupModalProps) {
  const [lang, setLang] = useState<'en' | 'hi' | 'mr'>('en')
  const [preview, setPreview] = useState<AlertPreview | null>(null)

  useEffect(() => {
    if (!zoneId) return
    api.getAlertPreview(zoneId, lang).then(setPreview).catch(() => setPreview(null))
  }, [zoneId, lang])

  if (!zoneId) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-500" />
            Citizen Alert Simulation (WhatsApp/SMS)
          </h3>
          <button onClick={onClose} aria-label="Close alert preview" className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2">
          {(['en', 'hi', 'mr'] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                lang === l
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {l === 'en' ? 'English' : l === 'hi' ? 'हिंदी' : 'मराठी'}
            </button>
          ))}
        </div>

        {/* Phone Mockup */}
        <div className="rounded-2xl border-4 border-slate-800 bg-[#0b141a] text-slate-100 p-4 space-y-3 shadow-inner">
          <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800 pb-2">
            <span className="font-semibold text-emerald-400">HeatShield Nagpur Advisory</span>
            <span>SIMULATED</span>
          </div>
          <div className="bg-[#005c4b] text-white rounded-xl rounded-tl-none p-3 text-xs whitespace-pre-line leading-relaxed shadow">
            {preview ? preview.message : 'Loading alert preview...'}
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{preview?.disclaimer || 'Simulated alert; official IMD warnings take precedence. No real messages sent.'}</span>
        </div>
      </div>
    </div>
  )
}

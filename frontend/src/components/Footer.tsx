import { useTranslation } from 'react-i18next'

export function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="mt-12 border-t border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 py-6 px-4 text-xs text-slate-600 dark:text-slate-400">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <p className="max-w-3xl leading-relaxed">{t('footerDisclaimer')}</p>
        <div className="text-[11px] text-slate-500 shrink-0 space-y-1">
          <div>Facilities: © OpenStreetMap contributors (ODbL)</div>
          <div>Boundaries: Pilot analysis zones, not official ward boundaries</div>
        </div>
      </div>
    </footer>
  )
}

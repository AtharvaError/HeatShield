import { useEffect, useState } from 'react'
import { Clock, Pause, Play } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function TimeSlider() {
  const { hoursOffset, setHoursOffset } = useApp()
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      setHoursOffset(hoursOffset >= 72 ? -168 : hoursOffset + 6)
    }, 900)
    return () => window.clearInterval(id)
  }, [playing, hoursOffset, setHoursOffset])

  const formatOffset = (h: number) => {
    if (h === 0) return 'Now (Current)'
    if (h < 0) return `${Math.abs(h)}h ago (${(Math.abs(h) / 24).toFixed(1)}d past)`
    return `+${h}h forecast`
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Clock className="w-4 h-4 text-orange-500" />
          <span>Time Horizon:</span>
          <span className="text-orange-600 dark:text-orange-400 font-bold">{formatOffset(hoursOffset)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {[-72, -24, 0, 24, 48, 72].map((preset) => (
            <button
              key={preset}
              onClick={() => {
                setPlaying(false)
                setHoursOffset(preset)
              }}
              className={`px-2 py-1 rounded-md text-xs font-medium transition ${
                hoursOffset === preset
                  ? 'bg-orange-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {preset === 0 ? 'Now' : preset > 0 ? `+${preset}h` : `${preset}h`}
            </button>
          ))}
          <button
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause time animation' : 'Play time animation'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Animate'}
          </button>
        </div>
      </div>

      <input
        type="range"
        min={-168}
        max={72}
        step={3}
        value={hoursOffset}
        onChange={(e) => {
          setPlaying(false)
          setHoursOffset(Number(e.target.value))
        }}
        aria-label="Scrub past 7 days to next 72 hours forecast"
        className="w-full accent-orange-600 cursor-pointer"
      />
      <div className="flex justify-between text-[11px] text-slate-500 mt-1">
        <span>7 days ago (-168h)</span>
        <span>Present (0h)</span>
        <span>+72h Forecast</span>
      </div>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet.heat'
import { Layers } from 'lucide-react'
import { useApp } from '../context/AppContext'
import type { CommunityReport, Facility, MapLayer, ZoneRisk } from '../types'

interface HeatMapProps {
  zones: ZoneRisk[]
  facilities: Facility[]
  reports?: CommunityReport[]
  selectedZoneId: string | null
  onSelectZone: (zone: ZoneRisk) => void
  heightClass?: string
}

function getZoneColor(zone: ZoneRisk, layer: MapLayer): string {
  if (layer === 'risk') {
    if (zone.risk_level === 'Insufficient data' || zone.risk_score === null) return '#64748b'
    if (zone.risk_score >= 75) return '#b91c1c'
    if (zone.risk_score >= 50) return '#ea580c'
    if (zone.risk_score >= 25) return '#f59e0b'
    return '#0d9488'
  }
  if (layer === 'hazard' || layer === 'heatmap') {
    const lst = zone.lst_celsius
    if (lst === null) return '#64748b'
    if (lst >= 46) return '#b91c1c'
    if (lst >= 43.5) return '#ea580c'
    if (lst >= 40) return '#f59e0b'
    return '#0d9488'
  }
  if (layer === 'ndvi') {
    const ndvi = zone.ndvi_mean
    if (ndvi === null) return '#64748b'
    if (ndvi >= 0.4) return '#059669'
    if (ndvi >= 0.25) return '#10b981'
    if (ndvi >= 0.15) return '#f59e0b'
    return '#dc2626'
  }
  if (layer === 'population') {
    const pop = zone.total_population
    if (pop === null) return '#64748b'
    if (pop >= 65000) return '#b91c1c'
    if (pop >= 50000) return '#ea580c'
    if (pop >= 35000) return '#f59e0b'
    return '#0d9488'
  }
  return '#334155'
}

export function HeatMap({
  zones,
  facilities,
  reports = [],
  selectedZoneId,
  onSelectZone,
  heightClass = 'h-[480px]',
}: HeatMapProps) {
  const { darkMode } = useApp()
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const tileRef = useRef<L.TileLayer | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)
  const heatLayerRef = useRef<L.Layer | null>(null)

  const [activeLayer, setActiveLayer] = useState<MapLayer>('risk')
  const [showFacilities, setShowFacilities] = useState(true)
  const [hoveredZone, setHoveredZone] = useState<ZoneRisk | null>(null)

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return
    const map = L.map(mapContainerRef.current, {
      center: [21.1458, 79.0882],
      zoom: 12,
      zoomControl: true,
    })
    mapRef.current = map
    layerGroupRef.current = L.layerGroup().addTo(map)
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Switch dark/light basemap
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (tileRef.current) {
      map.removeLayer(tileRef.current)
    }
    // ponytail: keyless OSM tiles; CARTO basemaps now serve a watermarked
    // "API key required" placeholder. Swap back to CARTO + key for production styling.
    const url = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
    tileRef.current = L.tileLayer(url, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map)
  }, [darkMode])

  // Render polygons, heatmap, facilities & report pins
  useEffect(() => {
    const map = mapRef.current
    const group = layerGroupRef.current
    if (!map || !group) return

    group.clearLayers()
    if (heatLayerRef.current) {
      map.removeLayer(heatLayerRef.current)
      heatLayerRef.current = null
    }

    zones.forEach((z) => {
      const isSelected = z.id === selectedZoneId
      const fill = getZoneColor(z, activeLayer)
      const poly = L.geoJSON(z.geojson as unknown as GeoJSON.GeoJsonObject, {
        style: {
          color: isSelected ? '#ffffff' : '#0f172a',
          weight: isSelected ? 3 : 1,
          fillColor: fill,
          fillOpacity: activeLayer === 'heatmap' ? 0.25 : 0.62,
        },
      })
      poly.on('mouseover', () => setHoveredZone(z))
      poly.on('mouseout', () => setHoveredZone(null))
      poly.on('click', () => onSelectZone(z))
      poly.addTo(group)
    })

    // LST Heatmap layer
    if (activeLayer === 'heatmap') {
      const heatPoints: [number, number, number][] = zones
        .filter((z) => z.lst_celsius !== null)
        .map((z) => [
          z.centroid_lat,
          z.centroid_lon,
          Math.max(0.2, Math.min(1.0, ((z.lst_celsius as number) - 36) / 12)),
        ])
      // @ts-expect-error leaflet.heat attaches L.heatLayer
      if (typeof L.heatLayer === 'function' && heatPoints.length > 0) {
        // @ts-expect-error leaflet.heat
        heatLayerRef.current = L.heatLayer(heatPoints, {
          radius: 42,
          blur: 28,
          maxZoom: 15,
          gradient: { 0.2: '#0d9488', 0.5: '#f59e0b', 0.8: '#ea580c', 1.0: '#b91c1c' },
        }).addTo(map)
      }
    }

    // Facilities markers
    if (showFacilities || activeLayer === 'facilities') {
      const catColor: Record<string, string> = {
        hospital: '#ef4444',
        clinic: '#f97316',
        park: '#10b981',
        drinking_water: '#06b6d4',
        cooling_center: '#3b82f6',
        school: '#a855f7',
      }
      facilities.forEach((f) => {
        L.circleMarker([f.lat, f.lon], {
          radius: 5,
          color: '#ffffff',
          weight: 1,
          fillColor: catColor[f.category] || '#94a3b8',
          fillOpacity: 0.9,
        })
          .bindPopup(
            `<div class="text-xs"><strong>${f.name}</strong><br/>Category: ${f.category.replace('_', ' ')}</div>`
          )
          .addTo(group)
      })
    }

    // Community Report pins
    reports.forEach((r) => {
      if (r.lat == null || r.lon == null) return
      L.circleMarker([r.lat, r.lon], {
        radius: 6,
        color: '#fef08a',
        weight: 2,
        fillColor: r.status === 'verified' ? '#eab308' : '#38bdf8',
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<div class="text-xs"><strong>Community Report (${r.status})</strong><br/>${r.report_type.replace(/_/g, ' ')}<br/>${r.description}</div>`
        )
        .addTo(group)
    })
  }, [zones, facilities, reports, activeLayer, showFacilities, selectedZoneId, onSelectZone])

  const layers: { id: MapLayer; label: string }[] = [
    { id: 'risk', label: 'Risk' },
    { id: 'hazard', label: 'LST Surface' },
    { id: 'heatmap', label: 'Heat Island' },
    { id: 'ndvi', label: 'NDVI Green' },
    { id: 'population', label: 'Exposure' },
  ]

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg">
      {/* Layer Switcher */}
      <div className="absolute top-3 left-14 right-3 z-[400] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow pointer-events-auto">
          <Layers className="w-3.5 h-3.5 text-orange-500 ml-1.5 mr-1" />
          {layers.map((l) => (
            <button
              key={l.id}
              onClick={() => setActiveLayer(l.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                activeLayer === l.id
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {l.label}
            </button>
          ))}
          <button
            onClick={() => setShowFacilities((s) => !s)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
              showFacilities
                ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                : 'border-transparent text-slate-500'
            }`}
          >
            Facilities ({facilities.length})
          </button>
        </div>

        <div className="hidden md:block bg-slate-900/85 text-slate-200 text-[11px] px-2.5 py-1 rounded-lg border border-slate-700 pointer-events-auto">
          Pilot analysis zones, not official ward boundaries
        </div>
      </div>

      {/* Hover Card */}
      {hoveredZone && (
        <div className="absolute bottom-14 left-3 z-[400] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-xl max-w-xs pointer-events-none">
          <div className="text-xs font-mono text-slate-500">{hoveredZone.zone_code}</div>
          <div className="font-bold text-sm">{hoveredZone.name}</div>
          <div className="text-xs mt-1 flex items-center gap-3">
            <span>
              Risk: <strong>{hoveredZone.risk_score ?? 'Insufficient'}</strong> ({hoveredZone.risk_level})
            </span>
            <span>LST: {hoveredZone.lst_celsius ?? 'N/A'}°C</span>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-3 right-3 z-[400] bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-[11px] shadow flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#0d9488]" /> Low
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#f59e0b]" /> Moderate
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#ea580c]" /> High
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#b91c1c]" /> Very High
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#64748b]" /> Insufficient Data
        </span>
      </div>

      <div ref={mapContainerRef} className={`w-full ${heightClass}`} />
    </div>
  )
}

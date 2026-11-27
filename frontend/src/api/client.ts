import type {
  AlertPreview,
  AuditLogItem,
  CommunityReport,
  DataSourceHealth,
  ForecastPoint,
  Intervention,
  RiskMapResponse,
  SimulationResult,
} from '../types'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('heatshield_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      ...authHeaders(),
      ...(init?.headers || {}),
    },
  })
  if (!res.ok) {
    const errText = await res.text()
    throw new Error(errText || `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  getRiskMap: (hoursOffset = 0) =>
    request<RiskMapResponse>(`/risk-map?hours_offset=${hoursOffset}`),

  getForecast: (zoneId: string) =>
    request<{ zone_id: string; provider: string; status: string; series: ForecastPoint[] }>(
      `/forecast/${zoneId}`
    ),

  simulate: (payload: {
    zone_id: string
    add_tree_cover_pct: number
    add_cooling_centers: number
    add_water_points: number
    add_shade_structures: number
  }) =>
    request<SimulationResult>('/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getAlertPreview: (zoneId: string, language: string) =>
    request<AlertPreview>(`/alerts/preview?zone_id=${zoneId}&language=${language}`),

  getSourcesHealth: () =>
    request<{ count: number; sources: DataSourceHealth[] }>('/sources/health'),

  getReports: (zoneId?: string) =>
    request<{ count: number; reports: CommunityReport[] }>(
      zoneId ? `/reports?zone_id=${zoneId}` : '/reports'
    ),

  submitReport: (formData: FormData) =>
    request<CommunityReport>('/reports', {
      method: 'POST',
      body: formData,
    }),

  moderateReport: (reportId: string, status: string, moderatorNote: string) => {
    const fd = new FormData()
    fd.append('status', status)
    if (moderatorNote) fd.append('moderator_note', moderatorNote)
    return request<CommunityReport>(`/admin/reports/${reportId}/status`, {
      method: 'PATCH',
      body: fd,
    })
  },

  getInterventions: () =>
    request<{ count: number; interventions: Intervention[] }>('/interventions'),

  createIntervention: (payload: {
    zone_id: string
    action_type: string
    title: string
    description?: string
    priority_rank: number
    assigned_to?: string
  }) =>
    request<{ id: string; status: string; title: string }>('/interventions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  updateIntervention: (id: string, status: string) =>
    request<{ id: string; status: string }>(`/interventions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),

  getAuditLogs: () =>
    request<{ count: number; logs: AuditLogItem[] }>('/admin/audit-logs'),

  triggerIngest: (providerType: 'weather' | 'population' | 'satellite' | 'facilities') =>
    request<{ ingested: string; result: Record<string, unknown> }>(
      `/admin/ingest/${providerType}`,
      { method: 'POST' }
    ),

  toggleHeatwave: (enable: boolean) =>
    request<{ heatwave_simulated: boolean }>(`/demo/heatwave?enable=${enable}`, {
      method: 'POST',
    }),

  resetDemo: () =>
    request<{ status: string }>('/demo/reset', { method: 'POST' }),

  getDemoToken: (role: 'citizen' | 'authority' | 'admin') =>
    request<{ access_token: string; role: string; email: string }>('/auth/demo-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    }),
}

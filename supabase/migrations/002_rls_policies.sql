-- HeatShield Nagpur - Migration 002: Row-Level Security (RLS) & Storage Policies
-- Role is read strictly from JWT app_metadata: (auth.jwt() -> 'app_metadata' ->> 'role')

ALTER TABLE zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE weather_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE population_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE satellite_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read access for non-PII environmental & zone data
CREATE POLICY "Public read zones" ON zones FOR SELECT USING (true);
CREATE POLICY "Public read weather" ON weather_records FOR SELECT USING (true);
CREATE POLICY "Public read population" ON population_data FOR SELECT USING (true);
CREATE POLICY "Public read satellite" ON satellite_observations FOR SELECT USING (true);
CREATE POLICY "Public read facilities" ON facilities FOR SELECT USING (true);
CREATE POLICY "Public read risk" ON risk_assessments FOR SELECT USING (true);
CREATE POLICY "Public read data_sources" ON data_sources FOR SELECT USING (true);

-- Community reports:
-- Public sees only verified/resolved reports (and backend strips user_id from public DTO)
CREATE POLICY "Public read verified reports" ON community_reports
    FOR SELECT USING (status IN ('verified', 'resolved'));

-- Authenticated citizens can read their own reports (including pending/rejected)
CREATE POLICY "Users read own reports" ON community_reports
    FOR SELECT USING (auth.uid() = user_id);

-- Authority & Admin can read all reports
CREATE POLICY "Authority read all reports" ON community_reports
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role') IN ('authority', 'admin')
    );

-- Authenticated users can insert reports bound to their own auth.uid()
CREATE POLICY "Authenticated users create reports" ON community_reports
    FOR INSERT WITH CHECK (
        auth.role() = 'authenticated' AND auth.uid() = user_id
    );

-- Only Authority & Admin can moderate reports
CREATE POLICY "Authority update reports" ON community_reports
    FOR UPDATE USING (
        (auth.jwt() -> 'app_metadata' ->> 'role') IN ('authority', 'admin')
    );

-- Interventions: Public read, Authority/Admin write
CREATE POLICY "Public read interventions" ON interventions FOR SELECT USING (true);
CREATE POLICY "Authority manage interventions" ON interventions
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role') IN ('authority', 'admin')
    );

-- Audit logs: Authority & Admin read only; writes via service_role on backend
CREATE POLICY "Authority read audit_logs" ON audit_logs
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role') IN ('authority', 'admin')
    );

-- Private storage bucket for community report photos (no public listing)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'community-reports',
    'community-reports',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated upload report photo" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'community-reports' AND auth.role() = 'authenticated'
    );

CREATE POLICY "Authority or owner read report photo" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'community-reports' AND (
            auth.uid() = owner OR
            (auth.jwt() -> 'app_metadata' ->> 'role') IN ('authority', 'admin')
        )
    );

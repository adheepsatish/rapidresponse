-- ══════════════════════════════════════════════
-- RapidResponse — Supabase Schema
-- Run this in your Supabase SQL Editor
-- ══════════════════════════════════════════════

-- OTP codes
CREATE TABLE IF NOT EXISTS otp_codes (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  phone       VARCHAR(15) NOT NULL,
  code        VARCHAR(6)  NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Reporters
CREATE TABLE IF NOT EXISTS reporters (
  id                 UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  phone              VARCHAR(15) UNIQUE NOT NULL,
  is_blacklisted     BOOLEAN DEFAULT FALSE,
  false_report_count INT     DEFAULT 0,
  created_at         TIMESTAMPTZ DEFAULT NOW()
);

-- Volunteers
CREATE TABLE IF NOT EXISTS volunteers (
  id                  UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name                VARCHAR(100) NOT NULL,
  phone               VARCHAR(15)  UNIQUE NOT NULL,
  age                 INT CHECK (age >= 18),
  skills              TEXT[] DEFAULT '{}',
  equipment           TEXT[] DEFAULT '{}',
  is_location_active  BOOLEAN DEFAULT FALSE,
  lat                 DECIMAL(10,8),
  lng                 DECIMAL(11,8),
  location_updated_at TIMESTAMPTZ,
  availability_status VARCHAR(20) DEFAULT 'offline',
  performance_score   DECIMAL(3,2) DEFAULT 5.00,
  total_responses     INT DEFAULT 0,
  profile_photo_url   TEXT,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Emergencies
CREATE TABLE IF NOT EXISTS emergencies (
  id                 UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reporter_id        UUID REFERENCES reporters(id),
  emergency_type     VARCHAR(50),
  severity           VARCHAR(20) DEFAULT 'medium',
  description        TEXT,
  voice_transcript   TEXT,
  lat                DECIMAL(10,8) NOT NULL,
  lng                DECIMAL(11,8) NOT NULL,
  address            TEXT,
  image_urls         TEXT[] DEFAULT '{}',
  required_skills    TEXT[] DEFAULT '{}',
  required_equipment TEXT[] DEFAULT '{}',
  status             VARCHAR(30) DEFAULT 'reported',
  people_at_risk     INT DEFAULT 0,
  is_false_report    BOOLEAN DEFAULT FALSE,
  false_report_votes INT DEFAULT 0,
  resolution_note    TEXT,
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  resolved_at        TIMESTAMPTZ
);

-- Dispatches
CREATE TABLE IF NOT EXISTS dispatches (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  emergency_id UUID REFERENCES emergencies(id) ON DELETE CASCADE,
  volunteer_id UUID REFERENCES volunteers(id),
  match_score  DECIMAL(5,2),
  distance_km  DECIMAL(6,2),
  status       VARCHAR(20) DEFAULT 'notified',
  route_data   JSONB,
  notified_at  TIMESTAMPTZ DEFAULT NOW(),
  accepted_at  TIMESTAMPTZ,
  arrived_at   TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

-- Road hazard reports
CREATE TABLE IF NOT EXISTS road_reports (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reported_by UUID,
  report_type VARCHAR(50),
  lat         DECIMAL(10,8),
  lng         DECIMAL(11,8),
  description TEXT,
  is_active   BOOLEAN DEFAULT TRUE,
  expires_at  TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '6 hours'),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Enable RLS (disable for development, enable in production)
ALTER TABLE reporters     ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteers    ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergencies   ENABLE ROW LEVEL SECURITY;
ALTER TABLE dispatches    ENABLE ROW LEVEL SECURITY;
ALTER TABLE road_reports  ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_codes     ENABLE ROW LEVEL SECURITY;

-- ── Permissive dev policies (tighten in production)
CREATE POLICY "dev_all" ON reporters    FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "dev_all" ON volunteers   FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "dev_all" ON emergencies  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "dev_all" ON dispatches   FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "dev_all" ON road_reports FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "dev_all" ON otp_codes    FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ── Enable Realtime for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE emergencies;
ALTER PUBLICATION supabase_realtime ADD TABLE dispatches;
ALTER PUBLICATION supabase_realtime ADD TABLE volunteers;

-- ── Haversine distance function (metres)
CREATE OR REPLACE FUNCTION haversine_distance(
  lat1 FLOAT, lng1 FLOAT, lat2 FLOAT, lng2 FLOAT
) RETURNS FLOAT AS $$
DECLARE
  R     FLOAT := 6371000;
  phi1  FLOAT := radians(lat1);
  phi2  FLOAT := radians(lat2);
  dphi  FLOAT := radians(lat2 - lat1);
  dlam  FLOAT := radians(lng2 - lng1);
  a     FLOAT;
BEGIN
  a := sin(dphi/2)^2 + cos(phi1) * cos(phi2) * sin(dlam/2)^2;
  RETURN R * 2 * atan2(sqrt(a), sqrt(1 - a));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ── Skill/equipment/proximity scoring function
CREATE OR REPLACE FUNCTION find_matching_volunteers(
  p_lat              FLOAT,
  p_lng              FLOAT,
  p_radius_meters    INT,
  p_needed_skills    TEXT[],
  p_needed_equipment TEXT[]
)
RETURNS TABLE (
  volunteer_id   UUID,
  volunteer_name VARCHAR,
  volunteer_lat  DECIMAL,
  volunteer_lng  DECIMAL,
  skills         TEXT[],
  equipment      TEXT[],
  distance_m     FLOAT,
  match_score    FLOAT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    v.id,
    v.name,
    v.lat,
    v.lng,
    v.skills,
    v.equipment,
    haversine_distance(p_lat, p_lng, v.lat::FLOAT, v.lng::FLOAT) AS dist,
    (
      CASE
        WHEN array_length(p_needed_skills, 1) > 0
        THEN (SELECT COUNT(*)::FLOAT FROM unnest(p_needed_skills) s WHERE s = ANY(v.skills))
             / GREATEST(array_length(p_needed_skills, 1)::FLOAT, 1) * 40
        ELSE 40.0
      END
      +
      CASE
        WHEN array_length(p_needed_equipment, 1) > 0
        THEN (SELECT COUNT(*)::FLOAT FROM unnest(p_needed_equipment) e WHERE e = ANY(v.equipment))
             / GREATEST(array_length(p_needed_equipment, 1)::FLOAT, 1) * 30
        ELSE 30.0
      END
      +
      (1.0 - LEAST(haversine_distance(p_lat, p_lng, v.lat::FLOAT, v.lng::FLOAT)
                   / GREATEST(p_radius_meters::FLOAT, 1), 1.0)) * 20
      +
      COALESCE(v.performance_score::FLOAT / 5.0 * 10, 5.0)
    ) AS score
  FROM volunteers v
  WHERE
    v.is_location_active = TRUE
    AND v.availability_status = 'available'
    AND v.lat IS NOT NULL
    AND v.lng IS NOT NULL
    AND v.location_updated_at > NOW() - INTERVAL '5 minutes'
    AND haversine_distance(p_lat, p_lng, v.lat::FLOAT, v.lng::FLOAT) <= p_radius_meters
    AND v.id NOT IN (
      SELECT d.volunteer_id FROM dispatches d
      JOIN emergencies e ON d.emergency_id = e.id
      WHERE d.status IN ('accepted', 'en_route', 'arrived')
        AND e.status NOT IN ('resolved', 'archived')
        AND d.volunteer_id IS NOT NULL
    )
  ORDER BY score DESC
  LIMIT 20;
END;
$$ LANGUAGE plpgsql;

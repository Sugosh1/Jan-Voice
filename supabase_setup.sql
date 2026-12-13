-- ============================================================================
-- JAN VOICE — Gram Panchayat Grievance Redressal Portal
-- Supabase PostgreSQL Schema, Storage Buckets, Realtime & Seed Data
-- Run this entire script in the Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. FIELD PERSONNEL TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.field_personnel (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  department TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  demo_password TEXT NOT NULL,
  availability_status TEXT NOT NULL DEFAULT 'Available'
    CHECK (availability_status IN ('Available', 'Busy')),
  active_complaint_id TEXT NULL
);

-- ----------------------------------------------------------------------------
-- 2. COMPLAINTS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_code TEXT UNIQUE NOT NULL,
  citizen_name TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  citizen_email TEXT NOT NULL,
  service_type TEXT NOT NULL,
  description TEXT NOT NULL,
  initial_photo_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'In Progress', 'Work Completed', 'Issue Resolved')),
  assigned_personnel_id UUID NULL REFERENCES public.field_personnel(id) ON DELETE SET NULL,
  assigned_personnel_name TEXT NULL,
  resolution_description TEXT NULL,
  resolution_photo_url TEXT NULL,
  resolution_doc_url TEXT NULL,
  removal_requested BOOLEAN NOT NULL DEFAULT false,
  removal_reason TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Auto-update updated_at timestamp on row modification
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_complaints_updated_at ON public.complaints;
CREATE TRIGGER trg_complaints_updated_at
  BEFORE UPDATE ON public.complaints
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS) POLICIES FOR GITHUB PAGES FRONTEND DEMO
-- ----------------------------------------------------------------------------
ALTER TABLE public.field_personnel ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anon full access to field_personnel" ON public.field_personnel;
CREATE POLICY "Allow anon full access to field_personnel"
  ON public.field_personnel
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon full access to complaints" ON public.complaints;
CREATE POLICY "Allow anon full access to complaints"
  ON public.complaints
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 4. ENABLE SUPABASE REALTIME
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'complaints'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.complaints;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'field_personnel'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.field_personnel;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 5. STORAGE BUCKETS & PUBLIC ACCESS POLICIES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('complaint-photos', 'complaint-photos', true),
  ('resolution-proofs', 'resolution-proofs', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read complaint-photos" ON storage.objects;
CREATE POLICY "Public read complaint-photos"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'complaint-photos');

DROP POLICY IF EXISTS "Anon upload complaint-photos" ON storage.objects;
CREATE POLICY "Anon upload complaint-photos"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'complaint-photos');

DROP POLICY IF EXISTS "Public read resolution-proofs" ON storage.objects;
CREATE POLICY "Public read resolution-proofs"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'resolution-proofs');

DROP POLICY IF EXISTS "Anon upload resolution-proofs" ON storage.objects;
CREATE POLICY "Anon upload resolution-proofs"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'resolution-proofs');

-- ----------------------------------------------------------------------------
-- 6. PRE-SEEDED SAMPLE FIELD PERSONNEL (2 per Service Category)
-- ----------------------------------------------------------------------------
INSERT INTO public.field_personnel (staff_code, name, department, email, demo_password, availability_status, active_complaint_id)
VALUES
  ('FP-WAT-01', 'Ramesh Naik', 'Water Supply', 'ramesh.naik@janvoice.demo', 'staff123', 'Available', NULL),
  ('FP-WAT-02', 'Suresh Gowda', 'Water Supply', 'suresh.gowda@janvoice.demo', 'staff123', 'Available', NULL),
  ('FP-ROD-01', 'Mahesh Patil', 'Roads & Drainage', 'mahesh.patil@janvoice.demo', 'staff123', 'Available', NULL),
  ('FP-ROD-02', 'Kiran Kumar', 'Roads & Drainage', 'kiran.kumar@janvoice.demo', 'staff123', 'Available', NULL),
  ('FP-LGT-01', 'Prakash Shetty', 'Street Lights', 'prakash.shetty@janvoice.demo', 'staff123', 'Busy', 'JV-2026-1038'),
  ('FP-LGT-02', 'Vinay Rao', 'Street Lights', 'vinay.rao@janvoice.demo', 'staff123', 'Available', NULL),
  ('FP-SAN-01', 'Manjunath H', 'Sanitation & Waste', 'manjunath.h@janvoice.demo', 'staff123', 'Available', NULL),
  ('FP-SAN-02', 'Deepak S', 'Sanitation & Waste', 'deepak.s@janvoice.demo', 'staff123', 'Available', NULL),
  ('FP-HLT-01', 'Dr. Anita Kulkarni', 'Public Health', 'anita.kulkarni@janvoice.demo', 'staff123', 'Available', NULL),
  ('FP-HLT-02', 'Kavitha M', 'Public Health', 'kavitha.m@janvoice.demo', 'staff123', 'Available', NULL)
ON CONFLICT (staff_code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. PRE-SEEDED SAMPLE COMPLAINTS (For immediate testing)
-- ----------------------------------------------------------------------------
INSERT INTO public.complaints (
  complaint_code,
  citizen_name,
  contact_number,
  citizen_email,
  service_type,
  description,
  initial_photo_url,
  status,
  assigned_personnel_id,
  assigned_personnel_name
)
VALUES
  (
    'JV-2026-1042',
    'Rameshwar Prasad Verma',
    '9876543210',
    'citizen.demo@example.com',
    'Water Supply',
    'Main drinking water pipeline near the primary school junction has developed a leakage, causing low water pressure across 18 households and waterlogging on the lane.',
    'https://placehold.co/800x500/0F2C59/FFFFFF?text=Water+Pipeline+Leakage+Evidence',
    'Pending',
    NULL,
    NULL
  ),
  (
    'JV-2026-1038',
    'Sunita Devi Sharma',
    '9823415670',
    'sunita.demo@example.com',
    'Street Lights',
    'Four consecutive LED street light poles along the Panchayat Bhavan approach road have been non-functional for the past six days, creating safety concerns after dusk.',
    'https://placehold.co/800x500/2563EB/FFFFFF?text=Non-Functional+Street+Lights+Evidence',
    'In Progress',
    (SELECT id FROM public.field_personnel WHERE staff_code = 'FP-LGT-01' LIMIT 1),
    'Prakash Shetty'
  )
ON CONFLICT (complaint_code) DO NOTHING;

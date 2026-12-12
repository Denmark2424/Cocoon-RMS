-- ============================================================================
-- PTIR Cocoon Record Management System (COCOON-RMS)
-- Supabase PostgreSQL Schema & Seed Script
-- Run this in Supabase Dashboard -> SQL Editor
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users table (stores the authorized Admin account profile, credentials, & role)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Main cocoon harvest & sorting records table
CREATE TABLE IF NOT EXISTS public.cocoon_records (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  batch_no TEXT NOT NULL UNIQUE,
  farmer_name TEXT NOT NULL,
  cocoon_type TEXT NOT NULL,
  strain TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('Grade A', 'Grade B', 'Grade C', 'Defective')),
  weight NUMERIC(10, 2) NOT NULL CHECK (weight >= 0),
  moisture NUMERIC(5, 2) NOT NULL DEFAULT 11.50 CHECK (moisture >= 0 AND moisture <= 100),
  shell_ratio NUMERIC(5, 2) NOT NULL DEFAULT 18.00 CHECK (shell_ratio >= 0 AND shell_ratio <= 100),
  record_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Cocoon type thresholds & classification metadata
CREATE TABLE IF NOT EXISTS public.cocoon_type_settings (
  cocoon_type TEXT PRIMARY KEY,
  scientific_name TEXT NOT NULL,
  description TEXT,
  dot_color TEXT NOT NULL DEFAULT '#22c55e',
  optimal_threshold_kg NUMERIC(10, 2) NOT NULL DEFAULT 150.00,
  target_shell_ratio NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Useful indexes for fast search and filtering
CREATE INDEX IF NOT EXISTS idx_cocoon_records_record_date ON public.cocoon_records (record_date DESC);
CREATE INDEX IF NOT EXISTS idx_cocoon_records_type ON public.cocoon_records (cocoon_type);
CREATE INDEX IF NOT EXISTS idx_cocoon_records_grade ON public.cocoon_records (grade);

-- 4. Admin check helper function
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Resolve either email or username to the Admin email for login
CREATE OR REPLACE FUNCTION public.resolve_admin_login_email(identifier TEXT)
RETURNS TEXT
SECURITY DEFINER
SET search_path = public
LANGUAGE sql
STABLE
AS $$
  SELECT email
  FROM public.users
  WHERE (LOWER(email) = LOWER(TRIM(identifier)) OR LOWER(username) = LOWER(TRIM(identifier)))
    AND role = 'admin'
    AND is_active = TRUE
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_admin_login_email(TEXT) TO anon, authenticated;

-- Update authenticated Admin's email, username, and optionally password
CREATE OR REPLACE FUNCTION public.update_admin_credentials(
  new_email TEXT,
  new_username TEXT,
  new_password TEXT DEFAULT NULL
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public, auth, extensions
LANGUAGE plpgsql
AS $$
DECLARE
  target_uid UUID := auth.uid();
  clean_email TEXT := LOWER(TRIM(new_email));
  clean_username TEXT := TRIM(new_username);
  clean_password TEXT := NULLIF(TRIM(COALESCE(new_password, '')), '');
  hashed_pw TEXT;
BEGIN
  IF target_uid IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Only an active Admin can update credentials.';
  END IF;

  IF clean_email = '' OR clean_username = '' THEN
    RAISE EXCEPTION 'Email and username cannot be empty.';
  END IF;

  IF clean_password IS NOT NULL AND LENGTH(clean_password) < 6 THEN
    RAISE EXCEPTION 'New password must be at least 6 characters.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.users
    WHERE LOWER(email) = clean_email AND id <> target_uid
  ) THEN
    RAISE EXCEPTION 'Email is already in use.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.users
    WHERE LOWER(username) = LOWER(clean_username) AND id <> target_uid
  ) THEN
    RAISE EXCEPTION 'Username is already in use.';
  END IF;

  IF clean_password IS NOT NULL THEN
    hashed_pw := crypt(clean_password, gen_salt('bf'));
  END IF;

  UPDATE auth.users
  SET
    email = clean_email,
    encrypted_password = COALESCE(hashed_pw, encrypted_password),
    email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
    raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) ||
      jsonb_build_object('username', clean_username),
    updated_at = NOW()
  WHERE id = target_uid;

  UPDATE auth.identities
  SET
    identity_data = COALESCE(identity_data, '{}'::jsonb) ||
      jsonb_build_object('email', clean_email),
    updated_at = NOW()
  WHERE user_id = target_uid AND provider = 'email';

  UPDATE public.users
  SET
    email = clean_email,
    username = clean_username,
    password = COALESCE(hashed_pw, password),
    updated_at = NOW()
  WHERE id = target_uid;

  RETURN jsonb_build_object(
    'email', clean_email,
    'username', clean_username
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_admin_credentials(TEXT, TEXT, TEXT) TO authenticated;

-- 5. Grant table & sequence permissions and enable Row Level Security (RLS)
-- Read access (SELECT) is open to anon & authenticated; writes require an active Admin in public.users.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.cocoon_records FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.cocoon_type_settings FROM anon;
REVOKE ALL ON TABLE public.users FROM anon;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.cocoon_records TO anon;
GRANT SELECT ON TABLE public.cocoon_type_settings TO anon;
GRANT SELECT ON TABLE public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cocoon_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cocoon_type_settings TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocoon_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cocoon_type_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow admin read own user row" ON public.users;
CREATE POLICY "Allow admin read own user row"
  ON public.users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Allow read cocoon_records" ON public.cocoon_records;
CREATE POLICY "Allow read cocoon_records"
  ON public.cocoon_records FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow insert cocoon_records" ON public.cocoon_records;
CREATE POLICY "Allow insert cocoon_records"
  ON public.cocoon_records FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow update cocoon_records" ON public.cocoon_records;
CREATE POLICY "Allow update cocoon_records"
  ON public.cocoon_records FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow delete cocoon_records" ON public.cocoon_records;
CREATE POLICY "Allow delete cocoon_records"
  ON public.cocoon_records FOR DELETE
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Allow read cocoon_type_settings" ON public.cocoon_type_settings;
CREATE POLICY "Allow read cocoon_type_settings"
  ON public.cocoon_type_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow upsert cocoon_type_settings" ON public.cocoon_type_settings;
DROP POLICY IF EXISTS "Allow insert cocoon_type_settings" ON public.cocoon_type_settings;
CREATE POLICY "Allow insert cocoon_type_settings"
  ON public.cocoon_type_settings FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow update cocoon_type_settings" ON public.cocoon_type_settings;
CREATE POLICY "Allow update cocoon_type_settings"
  ON public.cocoon_type_settings FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow delete cocoon_type_settings" ON public.cocoon_type_settings;
CREATE POLICY "Allow delete cocoon_type_settings"
  ON public.cocoon_type_settings FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 6. Enable Realtime updates so mobile/office entries sync live
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'cocoon_records'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.cocoon_records;
  END IF;
END $$;

-- 7. Seed default classification thresholds
INSERT INTO public.cocoon_type_settings (cocoon_type, scientific_name, description, dot_color, optimal_threshold_kg, target_shell_ratio)
VALUES
  ('Mulberry', 'Bombyx mori', 'Domesticated mulberry silkworm cocoons; primary high-shell-ratio reelable silk.', '#e5e7eb', 400.00, 21.00),
  ('Tasar', 'Antheraea mylitta', 'Wild/semi-domesticated coppery-tan silk cocoons prized for coarse textured yarn.', '#facc15', 350.00, 14.00),
  ('Eri', 'Samia ricini', 'Peace-silk (ahimsa) open-ended cocoons used primarily for spun thermal fabrics.', '#f97316', 150.00, 13.00),
  ('Muga', 'Antheraea assamensis', 'Rare golden-luster cocoons requiring strict moisture control during sorting.', '#eab308', 100.00, 19.00)
ON CONFLICT (cocoon_type) DO NOTHING;

-- 8. Seed initial PTIR cocoon harvest records
INSERT INTO public.cocoon_records (batch_no, farmer_name, cocoon_type, strain, grade, weight, moisture, shell_ratio, record_date, notes)
VALUES
  ('#B-1042', 'DMMMSU-SRDI Rearing House 1', 'Mulberry', 'Bivoltine Hybrid', 'Grade A', 120.50, 11.20, 21.50, CURRENT_DATE, 'Uniform white cocoons, optimal moisture'),
  ('#B-1041', 'La Union Sericulture Coop', 'Tasar', 'Pure Bivoltine', 'Grade B', 85.00, 12.00, 14.00, CURRENT_DATE, 'Slight size variance, good reelability'),
  ('#B-1040', 'PTIR Demo Farm - North Wing', 'Muga', 'Bivoltine Hybrid', 'Grade A', 45.00, 10.80, 19.50, CURRENT_DATE - INTERVAL '1 day', 'Golden luster, high shell ratio'),
  ('#B-1039', 'San Juan Rearing Unit 3', 'Mulberry', 'Multivoltine', 'Defective', 18.20, 14.50, 19.00, CURRENT_DATE - INTERVAL '1 day', 'High moisture; separated for flossing'),
  ('#B-1037', 'Bacnotan Rearing House 2', 'Eri', 'Multivoltine', 'Grade A', 122.70, 11.50, 13.50, CURRENT_DATE - INTERVAL '2 days', 'Clean floss, ready for spinning'),
  ('#B-1036', 'PTIR Central Station', 'Mulberry', 'Pure Bivoltine', 'Grade A', 350.00, 11.00, 21.50, CURRENT_DATE - INTERVAL '3 days', 'Peak harvest lot'),
  ('#B-1035', 'Naguilian Cluster Farm', 'Tasar', 'Bivoltine Hybrid', 'Grade A', 155.50, 11.80, 14.50, CURRENT_DATE - INTERVAL '4 days', 'Sorted and sun-dried'),
  ('#B-1034', 'PTIR Demo Farm - South Wing', 'Muga', 'Pure Bivoltine', 'Grade A', 55.00, 11.10, 18.50, CURRENT_DATE - INTERVAL '5 days', 'Verified by office supervisor'),
  ('#B-1033', 'Balaoan Rearing Unit 1', 'Mulberry', 'Bivoltine Hybrid', 'Grade A', 361.30, 11.40, 22.00, CURRENT_DATE - INTERVAL '6 days', 'Top shell ratio batch'),
  ('#B-1032', 'Agoo Farmers Association', 'Eri', 'Multivoltine', 'Grade C', 57.30, 12.80, 12.50, CURRENT_DATE - INTERVAL '7 days', 'Mixed cocoon sizes'),
  ('#B-1031', 'San Gabriel Outpost', 'Tasar', 'Multivoltine', 'Defective', 80.00, 14.20, 13.50, CURRENT_DATE - INTERVAL '8 days', 'Stained & double cocoons separated')
ON CONFLICT (batch_no) DO NOTHING;

-- 9. Seed the single PTIR Admin user (edit email/password before running if desired)
DO $$
DECLARE
  admin_email TEXT := 'admin@ptir-cocoon.com';
  admin_password TEXT := 'Admin@12345';
  admin_full_name TEXT := 'PTIR Administrator';
  admin_username TEXT := 'admin';
  admin_id UUID := gen_random_uuid();
BEGIN
  SELECT id INTO admin_id FROM auth.users WHERE email = admin_email;

  IF admin_id IS NULL THEN
    admin_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      admin_id,
      'authenticated',
      'authenticated',
      admin_email,
      crypt(admin_password, gen_salt('bf')),
      NOW(),
      '',
      '',
      '',
      '',
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', admin_full_name, 'username', admin_username, 'role', 'admin'),
      NOW(),
      NOW()
    );
  ELSE
    UPDATE auth.users
    SET encrypted_password = crypt(admin_password, gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
        confirmation_token = COALESCE(confirmation_token, ''),
        recovery_token = COALESCE(recovery_token, ''),
        email_change_token_new = COALESCE(email_change_token_new, ''),
        email_change = COALESCE(email_change, ''),
        updated_at = NOW()
    WHERE id = admin_id;
  END IF;

  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  )
  VALUES (
    gen_random_uuid(),
    admin_id,
    jsonb_build_object('sub', admin_id::text, 'email', admin_email),
    'email',
    admin_id::text,
    NOW(),
    NOW(),
    NOW()
  )
  ON CONFLICT (provider_id, provider) DO NOTHING;

  INSERT INTO public.users (id, email, username, password, full_name, role, is_active)
  VALUES (
    admin_id,
    admin_email,
    admin_username,
    crypt(admin_password, gen_salt('bf')),
    admin_full_name,
    'admin',
    TRUE
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    username = EXCLUDED.username,
    password = EXCLUDED.password,
    full_name = EXCLUDED.full_name,
    role = 'admin',
    is_active = TRUE,
    updated_at = NOW();
END $$;

-- ============================================================================
-- PTIR Cocoon Record Management System (COCOON-RMS)
-- Standalone User Table & Single Admin User Setup
-- Run this in Supabase Dashboard -> SQL Editor if you already ran schema.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Create public.users table (and add password column if table already exists)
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

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS password TEXT NOT NULL DEFAULT '';

-- 2. Admin verification function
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

-- 3. Lock down public.users & enforce Admin-only writes on cocoon tables
REVOKE ALL ON TABLE public.users FROM anon;
GRANT SELECT ON TABLE public.users TO authenticated;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow admin read own user row" ON public.users;
CREATE POLICY "Allow admin read own user row"
  ON public.users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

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

-- 4. Create the single Admin user in auth.users, auth.identities, and public.users
DO $$
DECLARE
  admin_email TEXT := 'admin@ptir-cocoon.com';
  admin_password TEXT := 'Admin@12345';
  admin_full_name TEXT := 'PTIR Administrator';
  admin_username TEXT := 'admin';
  admin_id UUID;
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

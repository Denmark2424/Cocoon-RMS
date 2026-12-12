-- ============================================================================
-- PTIR Cocoon Record Management System (COCOON-RMS)
-- RPC Function: Verify & Update Admin Email, Username, and Password
-- Run this in Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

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

-- ============================================================================
-- PTIR Cocoon Record Management System (COCOON-RMS)
-- Migration: Allow adding custom Cocoon Types dynamically
-- Run this in Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Drop hardcoded cocoon_type CHECK constraints on both tables
DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT conname, conrelid::regclass AS tbl
    FROM pg_constraint
    WHERE contype = 'c'
      AND conrelid IN ('public.cocoon_records'::regclass, 'public.cocoon_type_settings'::regclass)
      AND pg_get_constraintdef(oid) ILIKE '%cocoon_type%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', c.tbl, c.conname);
  END LOOP;
END $$;

-- 2. Add description & dot_color columns to cocoon_type_settings
ALTER TABLE public.cocoon_type_settings
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS dot_color TEXT NOT NULL DEFAULT '#22c55e';

-- 3. Populate default descriptions and colors for existing seed types
UPDATE public.cocoon_type_settings
SET
  description = COALESCE(description, 'Domesticated mulberry silkworm cocoons; primary high-shell-ratio reelable silk.'),
  dot_color = '#e5e7eb'
WHERE cocoon_type = 'Mulberry';

UPDATE public.cocoon_type_settings
SET
  description = COALESCE(description, 'Wild/semi-domesticated coppery-tan silk cocoons prized for coarse textured yarn.'),
  dot_color = '#facc15'
WHERE cocoon_type = 'Tasar';

UPDATE public.cocoon_type_settings
SET
  description = COALESCE(description, 'Peace-silk (ahimsa) open-ended cocoons used primarily for spun thermal fabrics.'),
  dot_color = '#f97316'
WHERE cocoon_type = 'Eri';

UPDATE public.cocoon_type_settings
SET
  description = COALESCE(description, 'Rare golden-luster cocoons requiring strict moisture control during sorting.'),
  dot_color = '#eab308'
WHERE cocoon_type = 'Muga';

-- 4. Enable Realtime on cocoon_type_settings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'cocoon_type_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.cocoon_type_settings;
  END IF;
END $$;

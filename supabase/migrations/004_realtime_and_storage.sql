-- ============================================================================
-- HOSTEL PREMERE LEAGUE (HPL) - Migration 004: Supabase Realtime & Storage
-- ============================================================================

-- Enable Supabase Realtime publications for instant live score broadcasting
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'matches',
    'match_scores',
    'match_events',
    'match_results',
    'house_points',
    'announcements',
    'houses',
    'player_match_stats'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

-- Create Storage buckets for House Logos and Player Photos
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('house-logos', 'house-logos', TRUE),
  ('player-photos', 'player-photos', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Storage Policies: Public read, Super Admin upload/update/delete
DROP POLICY IF EXISTS "Public read house logos" ON storage.objects;
CREATE POLICY "Public read house logos" ON storage.objects
  FOR SELECT USING (bucket_id IN ('house-logos', 'player-photos'));

DROP POLICY IF EXISTS "Admin manage house logos and player photos" ON storage.objects;
CREATE POLICY "Admin manage house logos and player photos" ON storage.objects
  FOR ALL
  USING (bucket_id IN ('house-logos', 'player-photos') AND public.is_super_admin())
  WITH CHECK (bucket_id IN ('house-logos', 'player-photos') AND public.is_super_admin());

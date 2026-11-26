-- ============================================================================
-- OPTIONAL DEMO DATA SEED FOR SUPABASE (HOSTEL PREMERE LEAGUE)
-- Run this ONLY if you want sample houses, players, and a sample season in your
-- Supabase project for testing. Do NOT run in a production tournament unless intended.
-- ============================================================================

DO $$
DECLARE
  v_tourn_id UUID;
  v_h1 UUID; v_h2 UUID; v_h3 UUID; v_h4 UUID;
  v_s_cricket UUID; v_s_bball UUID; v_s_vball UUID; v_s_tow UUID; v_s_pball UUID; v_s_fball UUID;
BEGIN
  SELECT id INTO v_s_cricket FROM public.sports WHERE slug = 'cricket';
  SELECT id INTO v_s_bball FROM public.sports WHERE slug = 'basketball';
  SELECT id INTO v_s_vball FROM public.sports WHERE slug = 'volleyball';
  SELECT id INTO v_s_tow FROM public.sports WHERE slug = 'tug-of-war';
  SELECT id INTO v_s_pball FROM public.sports WHERE slug = 'pickleball';
  SELECT id INTO v_s_fball FROM public.sports WHERE slug = 'football';

  INSERT INTO public.houses (name, short_name, theme_color, description, is_active) VALUES
    ('Phoenix House', 'PHX', '#EF4444', 'Relentless pace and high-octane athleticism from North Wing.', TRUE),
    ('Titans House', 'TTN', '#00A3FF', 'Tactical discipline and powerhouse teamwork from East Block.', TRUE),
    ('Valkyrie House', 'VLK', '#F59E0B', 'Precision strategy and fearless comebacks from South Wing.', TRUE),
    ('Spartans House', 'SPT', '#10B981', 'Unbreakable grit and endurance champions from West Block.', TRUE)
  ON CONFLICT (short_name) DO NOTHING;

  SELECT id INTO v_h1 FROM public.houses WHERE short_name = 'PHX';
  SELECT id INTO v_h2 FROM public.houses WHERE short_name = 'TTN';
  SELECT id INTO v_h3 FROM public.houses WHERE short_name = 'VLK';
  SELECT id INTO v_h4 FROM public.houses WHERE short_name = 'SPT';

  INSERT INTO public.tournaments (name, season, start_date, end_date, status)
  VALUES ('Varamihir Sports 2026', 'Season 5 · 2026', CURRENT_DATE - 3, CURRENT_DATE + 14, 'active')
  RETURNING id INTO v_tourn_id;

  INSERT INTO public.competitions (tournament_id, sport_id, name, format) VALUES
    (v_tourn_id, v_s_cricket, 'Varamihir T10 Cricket Cup', 'league'),
    (v_tourn_id, v_s_bball, 'Varamihir 5v5 Basketball Championship', 'league'),
    (v_tourn_id, v_s_vball, 'Varamihir Volleyball Classic', 'league'),
    (v_tourn_id, v_s_tow, 'Varamihir Tug of War Arena', 'knockout'),
    (v_tourn_id, v_s_pball, 'Varamihir Pickleball Singles Open', 'singles'),
    (v_tourn_id, v_s_pball, 'Varamihir Pickleball Doubles Cup', 'doubles'),
    (v_tourn_id, v_s_fball, 'Varamihir 7-a-Side Football League', 'league');

  INSERT INTO public.announcements (title, content, priority, is_published) VALUES
    ('Welcome to Varamihir Sports 2026!', 'All six inter-house competitions are underway. Follow real-time live score updates, fixtures, and overall house standings right here.', 'important', TRUE),
    ('Finals Night Schedule Announced', 'Championship finals for Cricket, Football, and Tug of War will have live ball-by-ball and point-by-point score updates here.', 'normal', TRUE);
END $$;

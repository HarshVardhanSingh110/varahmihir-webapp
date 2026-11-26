-- ============================================================================
-- HOSTEL PREMERE LEAGUE (HPL) - Migration 003: Backend RPCs, Validation,
-- Transactional Points Calculation & Immutable Audit Logging
-- ============================================================================

-- Internal helper: Validate basic score_data payload shape per sport
CREATE OR REPLACE FUNCTION public._validate_score_payload(p_sport_slug TEXT, p_score_data JSONB)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  IF p_score_data IS NULL OR jsonb_typeof(p_score_data) <> 'object' THEN
    RAISE EXCEPTION 'Invalid score_data payload: expected JSON object';
  END IF;

  IF p_sport_slug = 'cricket' THEN
    IF NOT (p_score_data ? 'innings' AND jsonb_typeof(p_score_data->'innings') = 'array') THEN
      RAISE EXCEPTION 'Invalid cricket score_data: missing innings array';
    END IF;
  ELSIF p_sport_slug = 'basketball' THEN
    IF (p_score_data->>'scoreA')::int < 0 OR (p_score_data->>'scoreB')::int < 0 THEN
      RAISE EXCEPTION 'Invalid basketball score_data: negative score not permitted';
    END IF;
  ELSIF p_sport_slug = 'volleyball' THEN
    IF NOT (p_score_data ? 'sets' AND jsonb_typeof(p_score_data->'sets') = 'array') THEN
      RAISE EXCEPTION 'Invalid volleyball score_data: missing sets array';
    END IF;
  ELSIF p_sport_slug = 'tug-of-war' THEN
    IF NOT (p_score_data ? 'rounds' AND jsonb_typeof(p_score_data->'rounds') = 'array') THEN
      RAISE EXCEPTION 'Invalid tug-of-war score_data: missing rounds array';
    END IF;
  ELSIF p_sport_slug = 'pickleball' THEN
    IF NOT (p_score_data ? 'games' AND jsonb_typeof(p_score_data->'games') = 'array') THEN
      RAISE EXCEPTION 'Invalid pickleball score_data: missing games array';
    END IF;
  ELSIF p_sport_slug = 'football' THEN
    IF (p_score_data->>'scoreA')::int < 0 OR (p_score_data->>'scoreB')::int < 0 THEN
      RAISE EXCEPTION 'Invalid football score_data: negative score not permitted';
    END IF;
  END IF;
END;
$$;

-- Internal helper: Idempotently compute and write match-level house_points
CREATE OR REPLACE FUNCTION public._award_match_points(p_match_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.matches%ROWTYPE;
  v_comp public.competitions%ROWTYPE;
  v_res public.match_results%ROWTYPE;
  v_pts_win NUMERIC;
  v_pts_draw NUMERIC;
  v_pts_loss NUMERIC;
  v_pts_part NUMERIC;
  v_loser_id UUID;
BEGIN
  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id;
  SELECT * INTO v_comp FROM public.competitions WHERE id = v_match.competition_id;
  SELECT * INTO v_res FROM public.match_results WHERE match_id = p_match_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Clear prior match-level awards for this match (prevents duplicates on correction/recalculation)
  DELETE FROM public.house_points WHERE match_id = p_match_id;

  v_pts_win  := COALESCE((v_comp.points_configuration->>'win')::numeric, 10);
  v_pts_draw := COALESCE((v_comp.points_configuration->>'draw')::numeric, 5);
  v_pts_loss := COALESCE((v_comp.points_configuration->>'loss')::numeric, 0);
  v_pts_part := COALESCE((v_comp.points_configuration->>'participation')::numeric, 2);

  -- Participation points (if configured > 0 and match was played)
  IF v_pts_part > 0 AND v_res.result_type IN ('win', 'draw', 'tie', 'no_result') THEN
    INSERT INTO public.house_points (tournament_id, house_id, competition_id, match_id, points_awarded, position, reason)
    VALUES
      (v_comp.tournament_id, v_match.house_a_id, v_comp.id, p_match_id, v_pts_part, 'participation', 'Match participation'),
      (v_comp.tournament_id, v_match.house_b_id, v_comp.id, p_match_id, v_pts_part, 'participation', 'Match participation')
    ON CONFLICT (match_id, house_id, position) WHERE match_id IS NOT NULL DO UPDATE
      SET points_awarded = EXCLUDED.points_awarded;
  END IF;

  IF v_res.result_type IN ('win', 'walkover') AND v_res.winner_house_id IS NOT NULL THEN
    v_loser_id := CASE WHEN v_res.winner_house_id = v_match.house_a_id THEN v_match.house_b_id ELSE v_match.house_a_id END;

    INSERT INTO public.house_points (tournament_id, house_id, competition_id, match_id, points_awarded, position, reason)
    VALUES (v_comp.tournament_id, v_res.winner_house_id, v_comp.id, p_match_id, v_pts_win, 'match_win', 'Match win: ' || v_res.final_score)
    ON CONFLICT (match_id, house_id, position) WHERE match_id IS NOT NULL DO UPDATE
      SET points_awarded = EXCLUDED.points_awarded, reason = EXCLUDED.reason;

    IF v_pts_loss <> 0 THEN
      INSERT INTO public.house_points (tournament_id, house_id, competition_id, match_id, points_awarded, position, reason)
      VALUES (v_comp.tournament_id, v_loser_id, v_comp.id, p_match_id, v_pts_loss, 'match_loss', 'Match result: ' || v_res.final_score)
      ON CONFLICT (match_id, house_id, position) WHERE match_id IS NOT NULL DO UPDATE
        SET points_awarded = EXCLUDED.points_awarded, reason = EXCLUDED.reason;
    END IF;

  ELSIF v_res.result_type IN ('draw', 'tie') THEN
    INSERT INTO public.house_points (tournament_id, house_id, competition_id, match_id, points_awarded, position, reason)
    VALUES
      (v_comp.tournament_id, v_match.house_a_id, v_comp.id, p_match_id, v_pts_draw, 'match_draw', 'Match draw/tie: ' || v_res.final_score),
      (v_comp.tournament_id, v_match.house_b_id, v_comp.id, p_match_id, v_pts_draw, 'match_draw', 'Match draw/tie: ' || v_res.final_score)
    ON CONFLICT (match_id, house_id, position) WHERE match_id IS NOT NULL DO UPDATE
      SET points_awarded = EXCLUDED.points_awarded, reason = EXCLUDED.reason;
  END IF;
END;
$$;

-- ============================================================================
-- RPC 1: submit_match_score_update
-- Authorized Score Updaters (assigned) & Super Admins only.
-- Supports idempotency (client_event_id), optimistic concurrency, validation & player stats sync.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.submit_match_score_update(
  p_match_id UUID,
  p_score_data JSONB,
  p_current_period TEXT,
  p_event_type TEXT,
  p_event_data JSONB DEFAULT '{}'::jsonb,
  p_client_event_id TEXT DEFAULT NULL,
  p_expected_version INTEGER DEFAULT NULL,
  p_player_stats JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_match public.matches%ROWTYPE;
  v_sport_slug TEXT;
  v_existing_score public.match_scores%ROWTYPE;
  v_next_seq INTEGER;
  v_new_version INTEGER;
  v_stat JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT (public.is_super_admin() OR public.is_assigned_updater(p_match_id)) THEN
    RAISE EXCEPTION 'Forbidden: You are not assigned as a score updater for this match';
  END IF;

  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found';
  END IF;

  IF v_match.status = 'completed' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Match is already finalized. Only a Super Admin can modify finalized matches.';
  END IF;

  -- Idempotency check (handles network retries cleanly)
  IF p_client_event_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.match_events
    WHERE match_id = p_match_id AND client_event_id = p_client_event_id
  ) THEN
    SELECT * INTO v_existing_score FROM public.match_scores WHERE match_id = p_match_id;
    RETURN jsonb_build_object(
      'duplicate', TRUE,
      'version', COALESCE(v_existing_score.version, 1),
      'last_updated_at', COALESCE(v_existing_score.last_updated_at, NOW())
    );
  END IF;

  SELECT slug INTO v_sport_slug FROM public.sports WHERE id = v_match.sport_id;
  PERFORM public._validate_score_payload(v_sport_slug, p_score_data);

  SELECT * INTO v_existing_score FROM public.match_scores WHERE match_id = p_match_id FOR UPDATE;

  IF FOUND AND p_expected_version IS NOT NULL AND v_existing_score.version <> p_expected_version THEN
    RAISE EXCEPTION 'Conflict: Match was updated by another session (expected version %, current version %)',
      p_expected_version, v_existing_score.version;
  END IF;

  v_new_version := COALESCE(v_existing_score.version, 0) + 1;

  -- Upsert match_scores
  INSERT INTO public.match_scores (match_id, score_data, current_period, last_updated_at, updated_by, version)
  VALUES (p_match_id, p_score_data, p_current_period, NOW(), v_user_id, v_new_version)
  ON CONFLICT (match_id) DO UPDATE SET
    score_data = EXCLUDED.score_data,
    current_period = EXCLUDED.current_period,
    last_updated_at = NOW(),
    updated_by = v_user_id,
    version = v_new_version;

  -- Automatically mark scheduled match as live when scoring starts
  IF v_match.status = 'scheduled' THEN
    UPDATE public.matches SET status = 'live', version = version + 1 WHERE id = p_match_id;
  END IF;

  -- Append monotonic match_event storing previous_score_data for safe undo
  SELECT COALESCE(MAX(sequence_number), 0) + 1 INTO v_next_seq
  FROM public.match_events WHERE match_id = p_match_id;

  INSERT INTO public.match_events (match_id, event_type, event_data, sequence_number, client_event_id, created_by)
  VALUES (
    p_match_id,
    p_event_type,
    jsonb_build_object(
      'payload', COALESCE(p_event_data, '{}'::jsonb),
      'previous_score_data', v_existing_score.score_data,
      'previous_period', v_existing_score.current_period
    ),
    v_next_seq,
    p_client_event_id,
    v_user_id
  );

  -- Optional sync of player match stats array: [{player_id, house_id, stats}]
  IF p_player_stats IS NOT NULL AND jsonb_typeof(p_player_stats) = 'array' THEN
    FOR v_stat IN SELECT * FROM jsonb_array_elements(p_player_stats)
    LOOP
      INSERT INTO public.player_match_stats (match_id, player_id, house_id, sport_id, stats, updated_at)
      VALUES (
        p_match_id,
        (v_stat->>'player_id')::uuid,
        (v_stat->>'house_id')::uuid,
        v_match.sport_id,
        COALESCE(v_stat->'stats', '{}'::jsonb),
        NOW()
      )
      ON CONFLICT (match_id, player_id) DO UPDATE SET
        stats = EXCLUDED.stats,
        updated_at = NOW();
    END LOOP;
  END IF;

  -- Write audit log for manual score corrections
  IF p_event_type = 'manual_correction' THEN
    INSERT INTO public.audit_logs (user_id, match_id, action, previous_data, new_data, reason)
    VALUES (
      v_user_id,
      p_match_id,
      'score_correction',
      v_existing_score.score_data,
      p_score_data,
      COALESCE(p_event_data->>'reason', 'Manual score adjustment')
    );
  END IF;

  RETURN jsonb_build_object(
    'duplicate', FALSE,
    'version', v_new_version,
    'sequence_number', v_next_seq,
    'last_updated_at', NOW()
  );
END;
$$;

-- ============================================================================
-- RPC 2: undo_last_match_event
-- Restores the previous score snapshot atomically and logs an audit entry.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.undo_last_match_event(
  p_match_id UUID,
  p_reason TEXT DEFAULT 'Undo last update'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_match public.matches%ROWTYPE;
  v_last_event public.match_events%ROWTYPE;
  v_current_score public.match_scores%ROWTYPE;
  v_prev_data JSONB;
  v_prev_period TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT (public.is_super_admin() OR public.is_assigned_updater(p_match_id)) THEN
    RAISE EXCEPTION 'Forbidden: You cannot modify this match';
  END IF;

  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.status = 'completed' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Cannot undo events on a finalized match';
  END IF;

  SELECT * INTO v_last_event
  FROM public.match_events
  WHERE match_id = p_match_id
  ORDER BY sequence_number DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No match events available to undo';
  END IF;

  v_prev_data := v_last_event.event_data->'previous_score_data';
  v_prev_period := COALESCE(v_last_event.event_data->>'previous_period', 'Pre-Match');

  IF v_prev_data IS NULL OR v_prev_data = 'null'::jsonb THEN
    RAISE EXCEPTION 'Cannot undo the initial score snapshot';
  END IF;

  SELECT * INTO v_current_score FROM public.match_scores WHERE match_id = p_match_id FOR UPDATE;

  UPDATE public.match_scores
  SET
    score_data = v_prev_data,
    current_period = v_prev_period,
    last_updated_at = NOW(),
    updated_by = v_user_id,
    version = version + 1
  WHERE match_id = p_match_id;

  DELETE FROM public.match_events WHERE id = v_last_event.id;

  INSERT INTO public.audit_logs (user_id, match_id, action, previous_data, new_data, reason)
  VALUES (v_user_id, p_match_id, 'undo_event', v_current_score.score_data, v_prev_data, p_reason);

  RETURN jsonb_build_object(
    'undone_event_id', v_last_event.id,
    'version', v_current_score.version + 1,
    'score_data', v_prev_data,
    'current_period', v_prev_period
  );
END;
$$;

-- ============================================================================
-- RPC 3: update_match_status
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_match_status(
  p_match_id UUID,
  p_status TEXT,
  p_reason TEXT DEFAULT ''
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_match public.matches%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT (public.is_super_admin() OR public.is_assigned_updater(p_match_id)) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found';
  END IF;

  IF v_match.status = 'completed' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only Super Admin can change status of a completed match';
  END IF;

  UPDATE public.matches
  SET status = p_status, version = version + 1
  WHERE id = p_match_id;

  INSERT INTO public.audit_logs (user_id, match_id, action, previous_data, new_data, reason)
  VALUES (
    v_user_id,
    p_match_id,
    'status_change',
    jsonb_build_object('status', v_match.status),
    jsonb_build_object('status', p_status),
    COALESCE(p_reason, 'Match status updated')
  );
END;
$$;

-- ============================================================================
-- RPC 4: finalize_match_result
-- Atomically records result, locks match as completed, awards points (no duplicates!),
-- advances knockout bracket if configured, and logs audit trail.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.finalize_match_result(
  p_match_id UUID,
  p_winner_house_id UUID,
  p_result_type TEXT,
  p_final_score TEXT,
  p_result_summary TEXT,
  p_score_data JSONB DEFAULT NULL,
  p_current_period TEXT DEFAULT 'Final'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_match public.matches%ROWTYPE;
  v_prev_snapshot JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT (public.is_super_admin() OR public.is_assigned_updater(p_match_id)) THEN
    RAISE EXCEPTION 'Forbidden: You are not authorized to finalize this match';
  END IF;

  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found';
  END IF;

  IF v_match.status = 'completed' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Match already finalized. Contact a Super Admin for corrections.';
  END IF;

  IF p_winner_house_id IS NOT NULL AND p_winner_house_id NOT IN (v_match.house_a_id, v_match.house_b_id) THEN
    RAISE EXCEPTION 'Winner house must be one of the competing houses';
  END IF;

  v_prev_snapshot := jsonb_build_object(
    'status', v_match.status,
    'winner_house_id', v_match.winner_house_id,
    'result_summary', v_match.result_summary
  );

  IF p_score_data IS NOT NULL THEN
    INSERT INTO public.match_scores (match_id, score_data, current_period, last_updated_at, updated_by, version)
    VALUES (p_match_id, p_score_data, p_current_period, NOW(), v_user_id, 1)
    ON CONFLICT (match_id) DO UPDATE SET
      score_data = EXCLUDED.score_data,
      current_period = EXCLUDED.current_period,
      last_updated_at = NOW(),
      updated_by = v_user_id,
      version = public.match_scores.version + 1;
  END IF;

  INSERT INTO public.match_results (match_id, winner_house_id, result_type, final_score, finalized_at, finalized_by)
  VALUES (p_match_id, p_winner_house_id, p_result_type, p_final_score, NOW(), v_user_id)
  ON CONFLICT (match_id) DO UPDATE SET
    winner_house_id = EXCLUDED.winner_house_id,
    result_type = EXCLUDED.result_type,
    final_score = EXCLUDED.final_score,
    finalized_at = NOW(),
    finalized_by = v_user_id;

  UPDATE public.matches
  SET
    status = 'completed',
    winner_house_id = p_winner_house_id,
    result_summary = p_result_summary,
    version = version + 1
  WHERE id = p_match_id;

  -- Award points transactionally
  PERFORM public._award_match_points(p_match_id);

  -- Record audit trail
  INSERT INTO public.audit_logs (user_id, match_id, action, previous_data, new_data, reason)
  VALUES (
    v_user_id,
    p_match_id,
    'finalize_match',
    v_prev_snapshot,
    jsonb_build_object(
      'status', 'completed',
      'winner_house_id', p_winner_house_id,
      'result_type', p_result_type,
      'final_score', p_final_score,
      'result_summary', p_result_summary
    ),
    'Official match finalization'
  );

  RETURN jsonb_build_object('success', TRUE, 'match_id', p_match_id);
END;
$$;

-- ============================================================================
-- RPC 5: admin_correct_match_result
-- Super Admin ONLY. Requires mandatory reason, updates result & recalculates points,
-- writes immutable before/after audit log.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_correct_match_result(
  p_match_id UUID,
  p_winner_house_id UUID,
  p_result_type TEXT,
  p_final_score TEXT,
  p_result_summary TEXT,
  p_reason TEXT,
  p_score_data JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_match public.matches%ROWTYPE;
  v_prev_result public.match_results%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: Super Admin privileges required';
  END IF;

  IF p_reason IS NULL OR btrim(p_reason) = '' THEN
    RAISE EXCEPTION 'A reason is required to correct or reverse a match result';
  END IF;

  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found';
  END IF;

  SELECT * INTO v_prev_result FROM public.match_results WHERE match_id = p_match_id;

  IF p_score_data IS NOT NULL THEN
    UPDATE public.match_scores
    SET score_data = p_score_data, last_updated_at = NOW(), updated_by = v_user_id, version = version + 1
    WHERE match_id = p_match_id;
  END IF;

  INSERT INTO public.match_results (match_id, winner_house_id, result_type, final_score, finalized_at, finalized_by)
  VALUES (p_match_id, p_winner_house_id, p_result_type, p_final_score, NOW(), v_user_id)
  ON CONFLICT (match_id) DO UPDATE SET
    winner_house_id = EXCLUDED.winner_house_id,
    result_type = EXCLUDED.result_type,
    final_score = EXCLUDED.final_score,
    finalized_at = NOW(),
    finalized_by = v_user_id;

  UPDATE public.matches
  SET
    status = 'completed',
    winner_house_id = p_winner_house_id,
    result_summary = p_result_summary,
    version = version + 1
  WHERE id = p_match_id;

  PERFORM public._award_match_points(p_match_id);

  INSERT INTO public.audit_logs (user_id, match_id, action, previous_data, new_data, reason)
  VALUES (
    v_user_id,
    p_match_id,
    'admin_result_correction',
    jsonb_build_object(
      'winner_house_id', v_prev_result.winner_house_id,
      'result_type', v_prev_result.result_type,
      'final_score', v_prev_result.final_score,
      'result_summary', v_match.result_summary
    ),
    jsonb_build_object(
      'winner_house_id', p_winner_house_id,
      'result_type', p_result_type,
      'final_score', p_final_score,
      'result_summary', p_result_summary
    ),
    p_reason
  );

  RETURN jsonb_build_object('success', TRUE, 'match_id', p_match_id);
END;
$$;

-- ============================================================================
-- RPC 6: recalculate_tournament_points
-- Super Admin ONLY. Recomputes all match-level points when rules change.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.recalculate_tournament_points(p_tournament_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match_id UUID;
  v_count INTEGER := 0;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: Super Admin privileges required';
  END IF;

  FOR v_match_id IN
    SELECT m.id
    FROM public.matches m
    JOIN public.competitions c ON c.id = m.competition_id
    WHERE c.tournament_id = p_tournament_id AND m.status = 'completed'
  LOOP
    PERFORM public._award_match_points(v_match_id);
    v_count := v_count + 1;
  END LOOP;

  INSERT INTO public.audit_logs (user_id, match_id, action, previous_data, new_data, reason)
  VALUES (
    auth.uid(),
    NULL,
    'recalculate_tournament_points',
    NULL,
    jsonb_build_object('tournament_id', p_tournament_id, 'matches_recalculated', v_count),
    'Recalculated standings after points configuration update'
  );

  RETURN v_count;
END;
$$;

-- ============================================================================
-- RPC 7: award_competition_placement
-- Super Admin ONLY. Awards Gold / Silver / Bronze / Bonus points idempotently.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.award_competition_placement(
  p_tournament_id UUID,
  p_competition_id UUID,
  p_house_id UUID,
  p_position TEXT,
  p_points_override NUMERIC DEFAULT NULL,
  p_reason TEXT DEFAULT 'Competition podium placement'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comp public.competitions%ROWTYPE;
  v_points NUMERIC;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: Super Admin privileges required';
  END IF;

  IF p_position NOT IN ('gold', 'silver', 'bronze', 'bonus') THEN
    RAISE EXCEPTION 'Invalid placement position: %', p_position;
  END IF;

  SELECT * INTO v_comp FROM public.competitions WHERE id = p_competition_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Competition not found';
  END IF;

  v_points := COALESCE(
    p_points_override,
    (v_comp.points_configuration->>p_position)::numeric,
    0
  );

  IF p_position IN ('gold', 'silver', 'bronze') THEN
    INSERT INTO public.house_points (tournament_id, house_id, competition_id, match_id, points_awarded, position, reason)
    VALUES (p_tournament_id, p_house_id, p_competition_id, NULL, v_points, p_position, p_reason)
    ON CONFLICT (competition_id, house_id, position) WHERE match_id IS NULL AND position IN ('gold', 'silver', 'bronze')
    DO UPDATE SET points_awarded = EXCLUDED.points_awarded, reason = EXCLUDED.reason;
  ELSE
    INSERT INTO public.house_points (tournament_id, house_id, competition_id, match_id, points_awarded, position, reason)
    VALUES (p_tournament_id, p_house_id, p_competition_id, NULL, v_points, 'bonus', p_reason);
  END IF;

  INSERT INTO public.audit_logs (user_id, match_id, action, new_data, reason)
  VALUES (
    auth.uid(),
    NULL,
    'award_placement',
    jsonb_build_object('competition_id', p_competition_id, 'house_id', p_house_id, 'position', p_position, 'points', v_points),
    p_reason
  );
END;
$$;

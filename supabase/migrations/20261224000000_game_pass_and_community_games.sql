-- Game Pass (10 Dopes for 30 minutes of Arcade gaming) & Community Games
-- Apply this migration to Supabase to sync with the built-in Express database schema.

-- 1. Add game_pass_expires_at column to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS game_pass_expires_at timestamptz NULL;

-- 2. Atomic RPC to purchase or extend a 30-minute Game Pass for 10 Dopes
CREATE OR REPLACE FUNCTION public.purchase_game_pass()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cost constant integer := 10;
  v_duration constant interval := interval '30 minutes';
  v_profile public.profiles%ROWTYPE;
  v_unlimited boolean;
  v_base_ts timestamptz;
  v_next_exp timestamptz;
  v_next_dopes integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT *
    INTO v_profile
    FROM public.profiles
   WHERE id = v_uid
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  v_unlimited := COALESCE(v_profile.is_permanent_owner, false)
                 OR lower(v_profile.username) = 'owner';

  IF NOT v_unlimited AND COALESCE(v_profile.dopes, 0) < v_cost THEN
    RAISE EXCEPTION 'Not enough Dopes. You need % Dopes for 30 minutes of gaming.', v_cost;
  END IF;

  v_base_ts := GREATEST(now(), COALESCE(v_profile.game_pass_expires_at, now()));
  v_next_exp := v_base_ts + v_duration;
  v_next_dopes := CASE
    WHEN v_unlimited THEN COALESCE(v_profile.dopes, 0)
    ELSE GREATEST(0, COALESCE(v_profile.dopes, 0) - v_cost)
  END;

  UPDATE public.profiles
     SET dopes = v_next_dopes,
         game_pass_expires_at = v_next_exp
   WHERE id = v_uid;

  RETURN jsonb_build_object(
    'ok', true,
    'dopes', v_next_dopes,
    'game_pass_expires_at', v_next_exp,
    'charged', CASE WHEN v_unlimited THEN 0 ELSE v_cost END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.purchase_game_pass() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.purchase_game_pass() FROM anon;
GRANT EXECUTE ON FUNCTION public.purchase_game_pass() TO authenticated;

-- 3. Community Games table for player-created / AI-generated games
CREATE TABLE IF NOT EXISTS public.community_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 60),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 220),
  category text NOT NULL DEFAULT 'Arcade'
    CHECK (category IN ('Action', 'Arcade', 'Puzzle', 'Reflex', 'Classic', 'Chill')),
  accent text NOT NULL DEFAULT '#9CFC33',
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  creator_name text NOT NULL DEFAULT 'Player',
  code text NOT NULL CHECK (char_length(code) BETWEEN 20 AND 65000),
  plays integer NOT NULL DEFAULT 0 CHECK (plays >= 0),
  likes uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_games_created_at
  ON public.community_games (created_at DESC);

ALTER TABLE public.community_games ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "community_games_select_all" ON public.community_games;
CREATE POLICY "community_games_select_all"
  ON public.community_games
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "community_games_insert_auth" ON public.community_games;
CREATE POLICY "community_games_insert_auth"
  ON public.community_games
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "community_games_delete_creator_or_owner" ON public.community_games;
CREATE POLICY "community_games_delete_creator_or_owner"
  ON public.community_games
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = creator_id
    OR EXISTS (
      SELECT 1
        FROM public.profiles p
       WHERE p.id = auth.uid()
         AND (COALESCE(p.is_permanent_owner, false) OR lower(p.username) = 'owner')
    )
  );

-- 4. Atomic helper RPCs for community game plays & likes
CREATE OR REPLACE FUNCTION public.increment_community_game_play(p_game_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plays integer;
BEGIN
  UPDATE public.community_games
     SET plays = plays + 1
   WHERE id = p_game_id
   RETURNING plays INTO v_plays;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Game not found';
  END IF;

  RETURN v_plays;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_community_game_play(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_community_game_play(uuid) TO authenticated, anon;

CREATE OR REPLACE FUNCTION public.toggle_community_game_like(p_game_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_likes uuid[];
  v_liked boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT likes
    INTO v_likes
    FROM public.community_games
   WHERE id = p_game_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Game not found';
  END IF;

  IF v_uid = ANY(COALESCE(v_likes, ARRAY[]::uuid[])) THEN
    v_likes := array_remove(v_likes, v_uid);
    v_liked := false;
  ELSE
    v_likes := array_append(COALESCE(v_likes, ARRAY[]::uuid[]), v_uid);
    v_liked := true;
  END IF;

  UPDATE public.community_games
     SET likes = v_likes,
         updated_at = now()
   WHERE id = p_game_id;

  RETURN jsonb_build_object(
    'likedByMe', v_liked,
    'likeCount', COALESCE(array_length(v_likes, 1), 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_community_game_like(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.toggle_community_game_like(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.toggle_community_game_like(uuid) TO authenticated;

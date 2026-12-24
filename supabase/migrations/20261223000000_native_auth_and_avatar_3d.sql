-- =============================================================================
-- Migration: Native Username/Password Auth, Owner Account Sync, & 3D Avatar Economy
-- Target: Supabase (PostgreSQL)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Ensure Dopes economy & 3D Avatar columns exist on public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS dopes integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sent_messages_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS owned_designs text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS equipped_design_id text NULL,
  ADD COLUMN IF NOT EXISTS equipped_island_id text NULL,
  ADD COLUMN IF NOT EXISTS equipped_nameplate_id text NULL,
  ADD COLUMN IF NOT EXISTS is_permanent_owner boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS mod_expires_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS dopes_gifted_today integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS dopes_gift_date text NULL,
  ADD COLUMN IF NOT EXISTS disable_doomsday_animations boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS owned_avatar_items text[] NOT NULL DEFAULT ARRAY[
    'skin-classic', 'skin-peach', 'skin-tan', 'skin-brown', 'skin-espresso',
    'face-smile', 'face-cool-wink',
    'hair-none', 'hair-short-crop', 'hair-classic-sweep',
    'shirt-emerald-tee', 'shirt-slate-hoodie',
    'pants-dark-jeans', 'pants-slate-cargo',
    'acc-none'
  ]::text[],
  ADD COLUMN IF NOT EXISTS avatar_config jsonb NOT NULL DEFAULT jsonb_build_object(
    'skin', 'skin-classic',
    'face', 'face-smile',
    'hair', 'hair-short-crop',
    'shirt', 'shirt-emerald-tee',
    'pants', 'pants-dark-jeans',
    'accessory', 'acc-none'
  );

-- 2. Native username/password auto-confirmation for @chat.local accounts
--    (Lets users create an account with username + password immediately without email verification)
CREATE OR REPLACE FUNCTION public.auto_confirm_chat_local_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.email IS NOT NULL AND lower(NEW.email) LIKE '%@chat.local' AND NEW.email_confirmed_at IS NULL THEN
    NEW.email_confirmed_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_confirm_chat_local_user ON auth.users;
CREATE TRIGGER trg_auto_confirm_chat_local_user
  BEFORE INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_confirm_chat_local_user();

-- 3. 3D Avatar Item Catalog Table (source of truth for Dopes pricing)
CREATE TABLE IF NOT EXISTS public.avatar_items (
  id text PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('skin', 'face', 'hair', 'shirt', 'pants', 'accessory')),
  rarity text NOT NULL DEFAULT 'starter' CHECK (rarity IN ('starter', 'common', 'rare', 'epic', 'mythic')),
  price integer NOT NULL DEFAULT 0 CHECK (price >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.avatar_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read avatar catalog" ON public.avatar_items;
CREATE POLICY "Public read avatar catalog"
  ON public.avatar_items FOR SELECT
  USING (true);

INSERT INTO public.avatar_items (id, name, category, rarity, price) VALUES
  -- Starter Skin Tones (Free)
  ('skin-classic', 'Classic Fair', 'skin', 'starter', 0),
  ('skin-peach', 'Warm Peach', 'skin', 'starter', 0),
  ('skin-tan', 'Golden Tan', 'skin', 'starter', 0),
  ('skin-brown', 'Rich Bronze', 'skin', 'starter', 0),
  ('skin-espresso', 'Deep Espresso', 'skin', 'starter', 0),
  ('skin-cyber', 'Cyber Mint', 'skin', 'rare', 45),
  ('skin-obsidian', 'Void Obsidian', 'skin', 'epic', 90),
  -- Faces
  ('face-smile', 'Classic Smile', 'face', 'starter', 0),
  ('face-cool-wink', 'Friendly Wink', 'face', 'starter', 0),
  ('face-determined', 'Focused Hero', 'face', 'common', 30),
  ('face-star-eyes', 'Starry Hype', 'face', 'common', 40),
  ('face-gamer-visor', 'Pixel Shades', 'face', 'rare', 55),
  ('face-laser-eyes', 'Doom Gaze', 'face', 'mythic', 120),
  -- Hair
  ('hair-none', 'Clean Cut', 'hair', 'starter', 0),
  ('hair-short-crop', 'Classic Crop', 'hair', 'starter', 0),
  ('hair-classic-sweep', 'Side Sweep', 'hair', 'starter', 0),
  ('hair-spiky-neon', 'Neon Spikes', 'hair', 'common', 35),
  ('hair-bob-rose', 'Studio Bob', 'hair', 'common', 40),
  ('hair-dreads', 'Urban Locs', 'hair', 'rare', 55),
  ('hair-mohawk-cyber', 'Volt Mohawk', 'hair', 'rare', 65),
  ('hair-frost-flow', 'Glacier Flow', 'hair', 'epic', 95),
  -- Shirts
  ('shirt-emerald-tee', 'Emerald Tee', 'shirt', 'starter', 0),
  ('shirt-slate-hoodie', 'Slate Hoodie', 'shirt', 'starter', 0),
  ('shirt-varsity', 'Varsity Jacket', 'shirt', 'common', 40),
  ('shirt-tech-vest', 'Neon Techwear', 'shirt', 'rare', 55),
  ('shirt-flame-jersey', 'Flame Jersey', 'shirt', 'rare', 60),
  ('shirt-doom-armor', 'Latverian Plate', 'shirt', 'epic', 110),
  ('shirt-galaxy-suit', 'Cosmic Suit', 'shirt', 'mythic', 140),
  -- Pants
  ('pants-dark-jeans', 'Dark Denim', 'pants', 'starter', 0),
  ('pants-slate-cargo', 'Slate Cargo', 'pants', 'starter', 0),
  ('pants-white-joggers', 'Cloud Joggers', 'pants', 'common', 30),
  ('pants-neon-stripes', 'Cyber Track', 'pants', 'common', 45),
  ('pants-camo-tactical', 'Forest Tact', 'pants', 'rare', 55),
  ('pants-gold-greaves', 'Gilded Greaves', 'pants', 'epic', 95),
  -- Accessories
  ('acc-none', 'None', 'accessory', 'starter', 0),
  ('acc-beanie', 'Cuffed Beanie', 'accessory', 'common', 30),
  ('acc-shades', 'Aviator Shades', 'accessory', 'common', 35),
  ('acc-headphones', 'Pro Headset', 'accessory', 'rare', 50),
  ('acc-backpack', 'Jet Pack', 'accessory', 'rare', 65),
  ('acc-horns', 'Neon Horns', 'accessory', 'rare', 70),
  ('acc-halo', 'Ember Halo', 'accessory', 'epic', 95),
  ('acc-crown', 'Sovereign Crown', 'accessory', 'mythic', 130),
  ('acc-wings', 'Astral Wings', 'accessory', 'mythic', 150)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  rarity = EXCLUDED.rarity,
  price = EXCLUDED.price;

-- 4. Atomic Server-Side RPC: Purchase & Unlock a 3D Avatar Item using Dopes
CREATE OR REPLACE FUNCTION public.purchase_avatar_item(p_item_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_item public.avatar_items%ROWTYPE;
  v_is_owner boolean := false;
  v_owned text[];
  v_config jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_item FROM public.avatar_items WHERE id = p_item_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Avatar item not found';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  v_is_owner := lower(v_profile.username) = 'owner' OR COALESCE(v_profile.is_permanent_owner, false);
  v_owned := COALESCE(v_profile.owned_avatar_items, ARRAY[]::text[]);
  v_config := COALESCE(v_profile.avatar_config, '{}'::jsonb);

  IF NOT (p_item_id = ANY(v_owned)) THEN
    IF v_item.price > 0 AND NOT v_is_owner THEN
      IF COALESCE(v_profile.dopes, 0) < v_item.price THEN
        RAISE EXCEPTION 'Not enough Dopes. Need % Dopes.', v_item.price;
      END IF;
      UPDATE public.profiles
      SET dopes = dopes - v_item.price,
          owned_avatar_items = array_append(v_owned, p_item_id),
          avatar_config = v_config || jsonb_build_object(v_item.category, p_item_id)
      WHERE id = v_uid
      RETURNING * INTO v_profile;
    ELSE
      UPDATE public.profiles
      SET owned_avatar_items = array_append(v_owned, p_item_id),
          avatar_config = v_config || jsonb_build_object(v_item.category, p_item_id)
      WHERE id = v_uid
      RETURNING * INTO v_profile;
    END IF;
  ELSE
    UPDATE public.profiles
    SET avatar_config = v_config || jsonb_build_object(v_item.category, p_item_id)
    WHERE id = v_uid
    RETURNING * INTO v_profile;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'dopes', v_profile.dopes,
    'owned_avatar_items', v_profile.owned_avatar_items,
    'avatar_config', v_profile.avatar_config
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.purchase_avatar_item(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.purchase_avatar_item(text) TO authenticated;

-- 5. RPC: Save Equipped 3D Avatar Config (verifies ownership of each selected item)
CREATE OR REPLACE FUNCTION public.save_avatar_config(p_config jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_slot text;
  v_item_id text;
  v_item public.avatar_items%ROWTYPE;
  v_is_owner boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  v_is_owner := lower(v_profile.username) = 'owner' OR COALESCE(v_profile.is_permanent_owner, false);

  FOREACH v_slot IN ARRAY ARRAY['skin', 'face', 'hair', 'shirt', 'pants', 'accessory'] LOOP
    v_item_id := p_config ->> v_slot;
    IF v_item_id IS NOT NULL THEN
      SELECT * INTO v_item FROM public.avatar_items WHERE id = v_item_id AND category = v_slot;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid avatar item % for slot %', v_item_id, v_slot;
      END IF;
      IF v_item.price > 0 AND NOT v_is_owner AND NOT (v_item_id = ANY(COALESCE(v_profile.owned_avatar_items, ARRAY[]::text[]))) THEN
        RAISE EXCEPTION 'Item % is not unlocked yet', v_item_id;
      END IF;
    END IF;
  END LOOP;

  UPDATE public.profiles
  SET avatar_config = jsonb_build_object(
    'skin', COALESCE(p_config->>'skin', 'skin-classic'),
    'face', COALESCE(p_config->>'face', 'face-smile'),
    'hair', COALESCE(p_config->>'hair', 'hair-short-crop'),
    'shirt', COALESCE(p_config->>'shirt', 'shirt-emerald-tee'),
    'pants', COALESCE(p_config->>'pants', 'pants-dark-jeans'),
    'accessory', COALESCE(p_config->>'accessory', 'acc-none')
  )
  WHERE id = v_uid
  RETURNING * INTO v_profile;

  RETURN jsonb_build_object('ok', true, 'avatar_config', v_profile.avatar_config);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_avatar_config(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.save_avatar_config(jsonb) TO authenticated;

-- 6. Admin Update: Ensure 'owner' account exists and update its password in Supabase Auth
-- Replace <OWNER_PASSWORD> with your desired password before executing in Supabase SQL Editor.
DO $$
DECLARE
  v_owner_id uuid;
  v_owner_password text := NULLIF(current_setting('app.owner_password', true), '');
BEGIN
  IF v_owner_password IS NULL THEN
    RAISE NOTICE 'Set app.owner_password or substitute password in SQL Editor to update owner credentials.';
  ELSE
    SELECT id INTO v_owner_id FROM auth.users WHERE lower(email) = 'owner@chat.local' LIMIT 1;

    IF v_owner_id IS NULL THEN
      v_owner_id := gen_random_uuid();
      INSERT INTO auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at
      ) VALUES (
        '00000000-0000-0000-0000-000000000000',
        v_owner_id,
        'authenticated',
        'authenticated',
        'owner@chat.local',
        crypt(v_owner_password, gen_salt('bf')),
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        '{"username":"owner"}'::jsonb,
        now(),
        now()
      );
    ELSE
      UPDATE auth.users
      SET encrypted_password = crypt(v_owner_password, gen_salt('bf')),
          email_confirmed_at = COALESCE(email_confirmed_at, now()),
          updated_at = now()
      WHERE id = v_owner_id;
    END IF;

    INSERT INTO public.profiles (id, username, display_name, is_permanent_owner, dopes)
    VALUES (v_owner_id, 'owner', 'Owner', true, 999999)
    ON CONFLICT (id) DO UPDATE SET
      username = 'owner',
      is_permanent_owner = true,
      dopes = GREATEST(public.profiles.dopes, 999999);
  END IF;
END $$;

-- Holiday Edition (Wish Wall & Daily Gift Claims) + PhoneNo & External Message Bridge
-- Apply to Supabase to sync with the built-in Express server stores.

-- 1. Holiday Wishes & New Year Resolutions
CREATE TABLE IF NOT EXISTS public.holiday_wishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name text NOT NULL DEFAULT 'Member',
  category text NOT NULL DEFAULT 'christmas'
    CHECK (category IN ('christmas', 'newyear', 'shoutout')),
  text text NOT NULL CHECK (char_length(text) BETWEEN 3 AND 280),
  likes uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_holiday_wishes_created_at
  ON public.holiday_wishes (created_at DESC);

ALTER TABLE public.holiday_wishes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "holiday_wishes_select_all" ON public.holiday_wishes;
CREATE POLICY "holiday_wishes_select_all"
  ON public.holiday_wishes FOR SELECT USING (true);

DROP POLICY IF EXISTS "holiday_wishes_insert_own" ON public.holiday_wishes;
CREATE POLICY "holiday_wishes_insert_own"
  ON public.holiday_wishes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "holiday_wishes_delete_own_or_owner" ON public.holiday_wishes;
CREATE POLICY "holiday_wishes_delete_own_or_owner"
  ON public.holiday_wishes FOR DELETE TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()
         AND (COALESCE(p.is_permanent_owner, false) OR lower(p.username) = 'owner')
    )
  );

-- 2. Daily Holiday Dope Gift Claims (one claim per user per UTC day)
CREATE TABLE IF NOT EXISTS public.holiday_gift_claims (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  claim_date date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  amount integer NOT NULL DEFAULT 15 CHECK (amount > 0),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, claim_date)
);

ALTER TABLE public.holiday_gift_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "holiday_gift_claims_select_own" ON public.holiday_gift_claims;
CREATE POLICY "holiday_gift_claims_select_own"
  ON public.holiday_gift_claims FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- 3. PhoneNo & WhatsApp / Discord / Replit Bridge Config
CREATE TABLE IF NOT EXISTS public.phone_bridges (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  bridge_id text UNIQUE NOT NULL,
  secret_hash text,
  phone_number text,
  phone_verified boolean NOT NULL DEFAULT false,
  whatsapp_enabled boolean NOT NULL DEFAULT false,
  whatsapp_handle text NOT NULL DEFAULT '',
  discord_enabled boolean NOT NULL DEFAULT false,
  discord_handle text NOT NULL DEFAULT '',
  replit_enabled boolean NOT NULL DEFAULT false,
  replit_handle text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.phone_bridges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "phone_bridges_manage_own" ON public.phone_bridges;
CREATE POLICY "phone_bridges_manage_own"
  ON public.phone_bridges FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. Unified Incoming Messages (WhatsApp, Discord, Replit)
CREATE TABLE IF NOT EXISTS public.bridge_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('whatsapp', 'discord', 'replit')),
  sender text NOT NULL,
  sender_handle text,
  channel text,
  text text NOT NULL CHECK (char_length(text) <= 2000),
  external_id text,
  read boolean NOT NULL DEFAULT false,
  is_test boolean NOT NULL DEFAULT false,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bridge_messages_user_received
  ON public.bridge_messages (user_id, received_at DESC);

ALTER TABLE public.bridge_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bridge_messages_select_own" ON public.bridge_messages;
CREATE POLICY "bridge_messages_select_own"
  ON public.bridge_messages FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "bridge_messages_update_own" ON public.bridge_messages;
CREATE POLICY "bridge_messages_update_own"
  ON public.bridge_messages FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "bridge_messages_delete_own" ON public.bridge_messages;
CREATE POLICY "bridge_messages_delete_own"
  ON public.bridge_messages FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

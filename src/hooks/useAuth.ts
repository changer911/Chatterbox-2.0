import { useEffect, useState, useCallback, useRef } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  supabase,
  isSupabaseConfigured,
  isFirebaseConfigured,
  firebaseSignInWithGoogle,
  localSignInById,
  localSignInVerifiedOwner,
  activateDatabaseFallback,
  isUsingDatabaseFallback,
  supabaseUrl,
} from '@/lib/supabase';
import { isModerator, type AvatarConfig3D, type Profile, type PresenceStatus } from '@/lib/types';
import { hasUnlimitedDopes } from '@/lib/roles';
import {
  applyDesignAction,
  recordSentMessageReward,
} from '@/lib/dopesStore';
import {
  getAvatarItemById,
  getOwnedAvatarItems,
  isAvatarItemOwned,
  normalizeAvatarConfig,
} from '@/lib/avatar3dCatalog';
import { GAME_PASS_COST_DOPES, GAME_PASS_DURATION_MS } from '@/lib/gameCatalog';
import { saveStoredChatBgId } from '@/lib/chatBackground';
import {
  isSafeImageUrl,
  isValidUsername,
  validateImageUpload,
} from '@/lib/security';

let memoryOwnerToken: string | null = null;

function isDatabaseUnavailableError(err: unknown): boolean {
  const raw =
    err instanceof Error
      ? err.message
      : err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err ?? '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('fetch failed') ||
    lower.includes('timeout') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('schema cache') ||
    lower.includes('could not find') ||
    lower.includes('does not exist') ||
    lower.includes('database error') ||
    lower.includes('internal server error') ||
    lower.includes('pgrst') ||
    lower.includes('unexpected token') ||
    lower.includes('email not confirmed') ||
    lower.includes('forbidden use of secret api key') ||
    lower.includes('secret api key in browser') ||
    lower.includes('invalid api key') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504')
  );
}

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [ownerNeedsClaim, setOwnerNeedsClaim] = useState(false);
  const [dbSourceVersion, setDbSourceVersion] = useState(0);
  const mounted = useRef(true);
  const profileRef = useRef<Profile | null>(null);
  profileRef.current = profile;

  const loadProfile = useCallback(async (uid: string) => {
    const readFallbackPrefs = () => {
      let storedIslandId: string | null = null;
      let storedNameplateId: string | null = null;
      let storedDisableDoomsday = false;
      let storedGamePassExpiresAt: string | null = null;
      try {
        storedIslandId = localStorage.getItem(`the-change-equipped-island-${uid}`);
        storedNameplateId = localStorage.getItem(`the-change-equipped-nameplate-${uid}`);
        storedDisableDoomsday =
          localStorage.getItem(`the-change-disable-doomsday-${uid}`) === '1';
        storedGamePassExpiresAt = localStorage.getItem(`the-change-game-pass-${uid}`);
      } catch {
        // Ignore storage error
      }
      return { storedIslandId, storedNameplateId, storedDisableDoomsday, storedGamePassExpiresAt };
    };

    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, created_at, avatar_url, status, display_name, bio, banner_design, custom_status, login_id, quote, profile_image_url, pronouns, location, bg_design, dopes, sent_messages_count, owned_designs, equipped_design_id, equipped_island_id, equipped_nameplate_id, is_permanent_owner, mod_expires_at, dopes_gifted_today, dopes_gift_date, disable_doomsday_animations, owned_avatar_items, avatar_config, game_pass_expires_at')
      .eq('id', uid)
      .maybeSingle();

    if (error) {
      // Fallback if remote Supabase instance hasn't applied newer column migrations yet
      const { data: fallbackData, error: fallbackErr } = await supabase
        .from('profiles')
        .select('id, username, created_at, avatar_url, status, display_name, bio, banner_design, custom_status, login_id, quote, profile_image_url, pronouns, location, bg_design, dopes, sent_messages_count, owned_designs, equipped_design_id')
        .eq('id', uid)
        .maybeSingle();
      if (fallbackErr) {
        console.error('Failed to load profile:', fallbackErr.message);
        return null;
      }
      if (!fallbackData) return null;
      const { storedIslandId, storedNameplateId, storedDisableDoomsday, storedGamePassExpiresAt } =
        readFallbackPrefs();
      return {
        ...(fallbackData as Profile),
        equipped_island_id: (fallbackData as Profile).equipped_island_id ?? storedIslandId,
        equipped_nameplate_id: (fallbackData as Profile).equipped_nameplate_id ?? storedNameplateId,
        disable_doomsday_animations:
          (fallbackData as Profile).disable_doomsday_animations ?? storedDisableDoomsday,
        game_pass_expires_at:
          (fallbackData as Profile).game_pass_expires_at ?? storedGamePassExpiresAt,
      };
    }
    if (!data) return null;
    const { storedDisableDoomsday, storedGamePassExpiresAt } = readFallbackPrefs();
    const prof = data as Profile;
    return {
      ...prof,
      disable_doomsday_animations:
        prof.disable_doomsday_animations === true || storedDisableDoomsday,
      game_pass_expires_at: prof.game_pass_expires_at ?? storedGamePassExpiresAt,
    };
  }, []);

  useEffect(() => {
    mounted.current = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted.current) return;
        setSession(data.session);
        if (data.session) {
          loadProfile(data.session.user.id).then((p) => {
            if (mounted.current) {
              setProfile(p);
              setLoading(false);
            }
          });
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted.current) {
          setLoading(false);
        }
      });

    if ((!isSupabaseConfigured || isUsingDatabaseFallback()) && !isFirebaseConfigured) {
      fetch('/api/auth/owner-status')
        .then((res) => (res.ok ? res.json() : null))
        .then((status: { claimed?: boolean } | null) => {
          if (mounted.current && status && typeof status.claimed === 'boolean') {
            setOwnerNeedsClaim(!status.claimed);
          }
        })
        .catch(() => {
          // Ignore status fetch error if server is unreachable
        });
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      (async () => {
        if (!mounted.current) return;
        setSession(newSession);
        if (newSession) {
          const p = await loadProfile(newSession.user.id);
          if (mounted.current) setProfile(p);
        } else {
          setProfile(null);
        }
        setLoading(false);
      })();
    });

    return () => {
      mounted.current = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile, dbSourceVersion]);

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return;
    const ch = supabase
      .channel(`profile-self-${uid}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` },
        (payload) => {
          const updated = payload.new as Profile;
          setProfile((prev) => (prev ? { ...prev, ...updated } : updated));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [session?.user?.id, dbSourceVersion]);

  const applyFallbackSession = useCallback(
    async (nextSession: Session) => {
      setDbSourceVersion((v) => v + 1);
      if (mounted.current) {
        setSession(nextSession);
      }
      const p = await loadProfile(nextSession.user.id);
      if (mounted.current) {
        setProfile(p);
        setLoading(false);
      }
    },
    [loadProfile],
  );

  const verifyOwnerViaServer = useCallback(
    async (password: string, switchToFallback: boolean) => {
      const res = await fetch('/api/auth/owner-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        needsClaim?: boolean;
        ownerToken?: string;
      };
      if (res.status === 409 && body.needsClaim) {
        setOwnerNeedsClaim(true);
        throw new Error(body.error || 'Owner password has not been set up yet.');
      }
      if (!res.ok) {
        throw new Error(body.error || 'Invalid login credentials');
      }
      memoryOwnerToken = typeof body.ownerToken === 'string' ? body.ownerToken : null;
      setOwnerNeedsClaim(false);
      if (switchToFallback) {
        activateDatabaseFallback();
      }
      const result = await localSignInVerifiedOwner(memoryOwnerToken ?? undefined);
      await applyFallbackSession(result.session);
      return result;
    },
    [applyFallbackSession],
  );

  const signUp = useCallback(
    async (username: string, password: string) => {
      const cleanUsername = username.trim();
      if (!isValidUsername(cleanUsername)) {
        throw new Error('Invalid username format.');
      }
      if (isModerator(cleanUsername)) {
        throw new Error('This username is reserved. Please sign in or choose another username.');
      }
      const email = `${cleanUsername.toLowerCase()}@chat.local`;
      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username: cleanUsername } },
        });
        if (error) throw error;
        // If signUp didn't return a session (email confirmation required),
        // try signing in immediately — the trigger auto-confirms the email.
        if (data && !data.session) {
          const { data: signInData, error: signInError } =
            await supabase.auth.signInWithPassword({ email, password });
          if (signInError) throw signInError;
          return signInData;
        }
        return data;
      } catch (err) {
        if (isSupabaseConfigured && !isUsingDatabaseFallback() && isDatabaseUnavailableError(err)) {
          const fallbackClient = activateDatabaseFallback();
          const { data: fbData, error: fbError } = await fallbackClient.auth.signUp({
            email,
            password,
            options: { data: { username: cleanUsername } },
          });
          if (fbError) throw fbError;
          if (fbData?.session) {
            await applyFallbackSession(fbData.session);
          }
          return fbData;
        }
        throw err;
      }
    },
    [applyFallbackSession],
  );

  const signIn = useCallback(
    async (username: string, password: string) => {
      const cleanUser = username.trim();
      const lowerUser = cleanUser.toLowerCase();
      let email = (lowerUser.includes('@') ? lowerUser : `${lowerUser}@chat.local`).toLowerCase();

      try {
        const { data: emailResult } = await supabase.rpc('get_auth_email_by_username', {
          p_username: cleanUser,
        });
        if (typeof emailResult === 'string' && emailResult.trim()) {
          email = emailResult.trim().toLowerCase();
        }
      } catch {
        // Proceed with inferred email if RPC is unavailable
      }

      const isOwnerAlias = lowerUser === 'owner' || email === 'owner@chat.local';

      if ((!isSupabaseConfigured || isUsingDatabaseFallback()) && isOwnerAlias) {
        return verifyOwnerViaServer(password, false);
      }

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        return data;
      } catch (err) {
        if (isSupabaseConfigured && !isUsingDatabaseFallback()) {
          if (isOwnerAlias) {
            try {
              return await verifyOwnerViaServer(password, true);
            } catch (ownerErr) {
              // Surface explicit error when owner password check fails on unreachable DB
              if (isDatabaseUnavailableError(err)) throw ownerErr;
              throw err;
            }
          }
          if (isDatabaseUnavailableError(err)) {
            const fallbackClient = activateDatabaseFallback();
            const { data: fbData, error: fbError } =
              await fallbackClient.auth.signInWithPassword({
                email,
                password,
              });
            if (fbError) throw fbError;
            if (fbData?.session) {
              await applyFallbackSession(fbData.session);
            }
            return fbData;
          }
        }
        throw err;
      }
    },
    [applyFallbackSession, verifyOwnerViaServer],
  );

  const claimOwnerAccess = useCallback(async (password: string) => {
    if (isSupabaseConfigured && !isUsingDatabaseFallback()) {
      throw new Error('Owner setup is managed by Supabase Auth.');
    }
    const res = await fetch('/api/auth/owner-claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      ownerToken?: string;
    };
    if (!res.ok) {
      if (res.status === 409) {
        setOwnerNeedsClaim(false);
      }
      throw new Error(body.error || 'Could not set owner password.');
    }
    memoryOwnerToken = typeof body.ownerToken === 'string' ? body.ownerToken : null;
    setOwnerNeedsClaim(false);
    return localSignInVerifiedOwner(memoryOwnerToken ?? undefined);
  }, []);

  const signInById = useCallback(
    async (loginId: string) => {
      if (!isSupabaseConfigured || isUsingDatabaseFallback()) {
        return localSignInById(loginId);
      }
      try {
        const res = await fetch(`${supabaseUrl}/functions/v1/login-by-id`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ loginId }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || `Login failed (${res.status})`;
          if (res.status >= 500 || isDatabaseUnavailableError(msg)) {
            throw new Error(msg);
          }
          throw new Error(body.error || 'Invalid login ID');
        }
        const { accessToken, refreshToken } = await res.json();
        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) throw error;
        return data;
      } catch (err) {
        if (isDatabaseUnavailableError(err)) {
          activateDatabaseFallback();
          const result = await localSignInById(loginId);
          await applyFallbackSession(result.session);
          return result;
        }
        throw err;
      }
    },
    [applyFallbackSession],
  );

  const signInWithGoogle = useCallback(async () => {
    return firebaseSignInWithGoogle();
  }, []);

  const signOut = useCallback(async () => {
    memoryOwnerToken = null;
    await supabase.auth.signOut();
    setProfile(null);
  }, []);

  const uploadAvatar = useCallback(
    async (file: File): Promise<string | null> => {
      if (!profile) return null;
      const check = validateImageUpload(file);
      if (!check.ok) {
        console.warn(check.error);
        return null;
      }
      const filePath = `${profile.id}/${Date.now()}.${check.extension}`;

      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true, contentType: file.type || `image/${check.extension}` });
      if (upErr) {
        console.error('Avatar upload failed:', upErr.message);
        return null;
      }

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const publicUrl = pub.publicUrl;
      if (!isSafeImageUrl(publicUrl)) {
        console.error('Avatar URL rejected');
        return null;
      }

      const { error: dbErr } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', profile.id);
      if (dbErr) {
        console.error('Profile update failed:', dbErr.message);
        return null;
      }

      setProfile({ ...profile, avatar_url: publicUrl });
      return publicUrl;
    },
    [profile],
  );

  const changeUsername = useCallback(
    async (newUsername: string): Promise<boolean> => {
      if (!profile) return false;
      const { data, error } = await supabase.rpc('change_username', {
        p_new_username: newUsername.trim(),
      });
      if (error) {
        console.error('change_username failed:', error.message);
        return false;
      }
      const updated = data as string;
      if (updated) {
        setProfile({ ...profile, username: updated });
        return true;
      }
      return false;
    },
    [profile],
  );

  const changePassword = useCallback(
    async (newPassword: string): Promise<boolean> => {
      if (!isSupabaseConfigured && profileRef.current?.id === '10000000-0000-0000-0000-000000000001') {
        if (!memoryOwnerToken) {
          console.error('change_password failed: sign in again as owner first');
          return false;
        }
        const res = await fetch('/api/auth/owner-change', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${memoryOwnerToken}`,
          },
          body: JSON.stringify({ newPassword }),
        });
        if (!res.ok) {
          console.error('change_password failed:', res.status);
          return false;
        }
        return true;
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        console.error('change_password failed:', error.message);
        return false;
      }
      return true;
    },
    [],
  );

  const changePasswordWithCurrent = useCallback(
    async (currentPassword: string, newPassword: string): Promise<{ ok: boolean; message: string }> => {
      if (newPassword.length < 6) {
        return { ok: false, message: 'New password must be at least 6 characters.' };
      }
      if (isSupabaseConfigured) {
        const { data: userData } = await supabase.auth.getUser();
        const email = userData.user?.email;
        if (!email) return { ok: false, message: 'Your session expired. Please sign in again.' };
        const { error: verifyError } = await supabase.auth.signInWithPassword({
          email,
          password: currentPassword,
        });
        if (verifyError) return { ok: false, message: 'Current password is incorrect.' };
      }
      const ok = await changePassword(newPassword);
      return ok
        ? { ok: true, message: 'Password updated.' }
        : { ok: false, message: 'Could not update password. Please try again.' };
    },
    [changePassword],
  );

  const changeDisplayName = useCallback(
    async (newDisplayName: string): Promise<boolean> => {
      if (!profile) return false;
      const { data, error } = await supabase.rpc('change_display_name', {
        p_display_name: newDisplayName.trim(),
      });
      if (error) {
        console.error('change_display_name failed:', error.message);
        return false;
      }
      const updated = data as string | null;
      setProfile({ ...profile, display_name: updated });
      return true;
    },
    [profile],
  );

  const updateStatus = useCallback(
    async (status: PresenceStatus): Promise<void> => {
      if (!profile) return;
      const { error } = await supabase
        .from('profiles')
        .update({ status })
        .eq('id', profile.id);
      if (error) {
        console.error('Failed to update status:', error.message);
        return;
      }
      setProfile({ ...profile, status });
    },
    [profile],
  );

  const updateProfile = useCallback(
    async (updates: Partial<Pick<Profile, 'bio' | 'banner_design' | 'custom_status' | 'display_name' | 'quote' | 'profile_image_url' | 'pronouns' | 'location' | 'bg_design' | 'disable_doomsday_animations'>>): Promise<boolean> => {
      if (!profile) return false;
      if (
        updates.profile_image_url !== undefined &&
        updates.profile_image_url !== null &&
        !isSafeImageUrl(updates.profile_image_url)
      ) {
        return false;
      }
      if (updates.disable_doomsday_animations !== undefined) {
        try {
          if (updates.disable_doomsday_animations) {
            localStorage.setItem(`the-change-disable-doomsday-${profile.id}`, '1');
          } else {
            localStorage.removeItem(`the-change-disable-doomsday-${profile.id}`);
          }
        } catch {
          // Ignore storage error
        }
      }
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', profile.id);
      if (error) {
        console.error('Profile update failed:', error.message);
        return false;
      }
      setProfile({ ...profile, ...updates });
      return true;
    },
    [profile],
  );

  const updateBannerDesign = useCallback(
    async (designId: string): Promise<boolean> => {
      if (!profile) return false;
      const { error } = await supabase
        .from('profiles')
        .update({ banner_design: designId })
        .eq('id', profile.id);
      if (error) {
        console.error('Banner design update failed:', error.message);
        return false;
      }
      setProfile({ ...profile, banner_design: designId });
      return true;
    },
    [profile],
  );

  const updateBgDesign = useCallback(
    async (designId: string): Promise<boolean> => {
      if (!profile) return false;
      saveStoredChatBgId(profile.id, designId);
      setProfile((prev) => (prev ? { ...prev, bg_design: designId } : prev));
      const { error } = await supabase
        .from('profiles')
        .update({ bg_design: designId })
        .eq('id', profile.id);
      if (error) {
        console.error('Background design update failed:', error.message);
        return false;
      }
      return true;
    },
    [profile],
  );

  const recordMessageSentForDopes = useCallback(async () => {
    const current = profileRef.current;
    if (!current) return { nextCount: 0, dopes: 0, earnedBonus: false };
    const result = recordSentMessageReward(
      current.sent_messages_count ?? 0,
      current.dopes ?? 0,
    );
    const updated: Profile = {
      ...current,
      sent_messages_count: result.nextCount,
      dopes: result.dopes,
    };
    profileRef.current = updated;
    setProfile(updated);
    await supabase
      .from('profiles')
      .update({ sent_messages_count: result.nextCount, dopes: result.dopes })
      .eq('id', current.id);
    return result;
  }, []);

  const setLocalDopes = useCallback((nextDopes: number) => {
    const current = profileRef.current;
    if (!current || !Number.isFinite(nextDopes)) return;
    const updated: Profile = { ...current, dopes: Math.max(0, Math.floor(nextDopes)) };
    profileRef.current = updated;
    setProfile(updated);
  }, []);

  const buyOrToggleDesign = useCallback(async (designId: string) => {
    const current = profileRef.current;
    if (!current) {
      return { ok: false, message: 'Sign in first.', tone: 'error' as const };
    }
    const action = applyDesignAction(
      {
        dopes: current.dopes ?? 0,
        sentMessagesCount: current.sent_messages_count ?? 0,
        ownedDesigns: current.owned_designs ?? [],
        equippedDesignId: current.equipped_design_id ?? null,
        equippedIslandId: current.equipped_island_id ?? null,
        equippedNameplateId: current.equipped_nameplate_id ?? null,
      },
      designId,
      hasUnlimitedDopes(current),
    );
    if (!action.ok) {
      return { ok: false, message: action.message, tone: action.tone };
    }
    const nextIslandId = action.nextState.equippedIslandId ?? null;
    const nextNameplateId = action.nextState.equippedNameplateId ?? null;
    const updated: Profile = {
      ...current,
      dopes: action.nextState.dopes,
      owned_designs: action.nextState.ownedDesigns,
      equipped_design_id: action.nextState.equippedDesignId,
      equipped_island_id: nextIslandId,
      equipped_nameplate_id: nextNameplateId,
    };
    profileRef.current = updated;
    setProfile(updated);
    try {
      if (nextIslandId) {
        localStorage.setItem(`the-change-equipped-island-${current.id}`, nextIslandId);
      } else {
        localStorage.removeItem(`the-change-equipped-island-${current.id}`);
      }
      if (nextNameplateId) {
        localStorage.setItem(`the-change-equipped-nameplate-${current.id}`, nextNameplateId);
      } else {
        localStorage.removeItem(`the-change-equipped-nameplate-${current.id}`);
      }
    } catch {
      // Ignore storage error
    }
    const { error } = await supabase
      .from('profiles')
      .update({
        dopes: action.nextState.dopes,
        owned_designs: action.nextState.ownedDesigns,
        equipped_design_id: action.nextState.equippedDesignId,
        equipped_island_id: nextIslandId,
        equipped_nameplate_id: nextNameplateId,
      })
      .eq('id', current.id);
    if (error) {
      await supabase
        .from('profiles')
        .update({
          dopes: action.nextState.dopes,
          owned_designs: action.nextState.ownedDesigns,
          equipped_design_id: action.nextState.equippedDesignId,
        })
        .eq('id', current.id);
    }
    return { ok: true, message: action.message, tone: action.tone };
  }, []);

  const giftDopes = useCallback(
    async (recipientId: string, amount: number): Promise<{ ok: boolean; message: string }> => {
      const current = profileRef.current;
      if (!current) {
        return { ok: false, message: 'Sign in first.' };
      }
      const { data, error } = await supabase.rpc('gift_dopes', {
        p_recipient_id: recipientId,
        p_amount: amount,
      });
      if (error) {
        return { ok: false, message: error.message || 'Could not gift Dopes.' };
      }
      const payload = data as { message?: string; sender?: Profile } | null;
      if (payload?.sender) {
        const nextProf = { ...current, ...payload.sender };
        profileRef.current = nextProf;
        setProfile(nextProf);
      } else {
        const refreshed = await loadProfile(current.id);
        if (refreshed) {
          profileRef.current = refreshed;
          setProfile(refreshed);
        }
      }
      return { ok: true, message: payload?.message || `Gifted ${amount} Dopes!` };
    },
    [loadProfile],
  );

  const setUserRole = useCallback(
    async (
      targetUserId: string,
      opts: { permanentOwner?: boolean; modDurationMinutes?: number | null },
    ): Promise<{ ok: boolean; message?: string; profile?: Profile }> => {
      const { data, error } = await supabase.rpc('set_user_role', {
        p_target_user_id: targetUserId,
        p_permanent_owner: opts.permanentOwner,
        p_mod_duration_minutes: opts.modDurationMinutes,
      });
      if (error) {
        return { ok: false, message: error.message || 'Could not update role.' };
      }
      return { ok: true, profile: data as Profile };
    },
    [],
  );

  const fetchAllProfiles = useCallback(async (): Promise<Profile[]> => {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, status, custom_status, dopes, equipped_design_id, equipped_nameplate_id, is_permanent_owner, mod_expires_at, created_at')
      .order('username');
    if (error) {
      console.error('Failed to load profiles:', error.message);
      return [];
    }
    return (data as Profile[]) || [];
  }, []);

  const buyAvatarItem = useCallback(async (itemId: string) => {
    const current = profileRef.current;
    if (!current) {
      return { ok: false, message: 'Sign in first.', tone: 'error' as const };
    }
    const item = getAvatarItemById(itemId);
    if (!item) {
      return { ok: false, message: 'Avatar item not found.', tone: 'error' as const };
    }
    const unlimited = hasUnlimitedDopes(current);
    const owned = getOwnedAvatarItems(current);
    if (!owned.includes(itemId) && item.price > 0 && !unlimited && (current.dopes ?? 0) < item.price) {
      return {
        ok: false,
        message: `Need ${item.price} Dopes to unlock ${item.name}. You have ${current.dopes ?? 0}.`,
        tone: 'error' as const,
      };
    }

    const { data, error } = await supabase.rpc('purchase_avatar_item', {
      p_item_id: itemId,
    });

    if (!error && data && typeof data === 'object') {
      const payload = data as {
        dopes?: number;
        owned_avatar_items?: string[];
        avatar_config?: AvatarConfig3D;
      };
      const nextProf: Profile = {
        ...current,
        dopes: typeof payload.dopes === 'number' ? payload.dopes : current.dopes,
        owned_avatar_items: Array.isArray(payload.owned_avatar_items)
          ? payload.owned_avatar_items
          : Array.from(new Set([...owned, itemId])),
        avatar_config: normalizeAvatarConfig(payload.avatar_config ?? {
          ...normalizeAvatarConfig(current.avatar_config),
          [item.category]: itemId,
        }),
      };
      profileRef.current = nextProf;
      setProfile(nextProf);
      return {
        ok: true,
        message:
          owned.includes(itemId) || item.price === 0
            ? `Equipped ${item.name}!`
            : unlimited
              ? `Unlocked & equipped ${item.name}!`
              : `Purchased ${item.name} for ${item.price} Dopes!`,
        tone: 'success' as const,
      };
    }

    if (error && !error.message?.toLowerCase().includes('function')) {
      return {
        ok: false,
        message: error.message || 'Could not unlock avatar item.',
        tone: 'error' as const,
      };
    }

    // Fallback when remote Supabase hasn't run the new migration yet
    const alreadyOwned = owned.includes(itemId);
    const nextDopes =
      alreadyOwned || item.price === 0 || unlimited
        ? current.dopes ?? 0
        : Math.max(0, (current.dopes ?? 0) - item.price);
    const nextOwned = alreadyOwned ? owned : [...owned, itemId];
    const nextConfig: AvatarConfig3D = {
      ...normalizeAvatarConfig(current.avatar_config),
      [item.category]: itemId,
    };
    const updated: Profile = {
      ...current,
      dopes: nextDopes,
      owned_avatar_items: nextOwned,
      avatar_config: nextConfig,
    };
    profileRef.current = updated;
    setProfile(updated);
    await supabase
      .from('profiles')
      .update({
        dopes: nextDopes,
        owned_avatar_items: nextOwned,
        avatar_config: nextConfig,
      })
      .eq('id', current.id);
    return {
      ok: true,
      message: alreadyOwned ? `Equipped ${item.name}!` : `Unlocked ${item.name}!`,
      tone: 'success' as const,
    };
  }, []);

  const saveAvatarConfig = useCallback(async (config: AvatarConfig3D) => {
    const current = profileRef.current;
    if (!current) {
      return { ok: false, message: 'Sign in first.', tone: 'error' as const };
    }
    const clean = normalizeAvatarConfig(config);
    for (const id of Object.values(clean) as string[]) {
      if (!isAvatarItemOwned(current, id)) {
        return {
          ok: false,
          message: 'Unlock all selected items with Dopes before saving.',
          tone: 'error' as const,
        };
      }
    }
    const { data, error } = await supabase.rpc('save_avatar_config', {
      p_config: clean,
    });
    if (!error) {
      const payload = data as { avatar_config?: AvatarConfig3D } | null;
      const saved = normalizeAvatarConfig(payload?.avatar_config ?? clean);
      const nextProf: Profile = { ...current, avatar_config: saved };
      profileRef.current = nextProf;
      setProfile(nextProf);
      return { ok: true, message: '3D avatar outfit saved!', tone: 'success' as const };
    }
    const nextProf: Profile = { ...current, avatar_config: clean };
    profileRef.current = nextProf;
    setProfile(nextProf);
    await supabase
      .from('profiles')
      .update({ avatar_config: clean })
      .eq('id', current.id);
    return { ok: true, message: '3D avatar outfit saved!', tone: 'success' as const };
  }, []);

  const purchaseGamePass = useCallback(async () => {
    const current = profileRef.current;
    if (!current) {
      return { ok: false, message: 'Sign in first.', tone: 'error' as const };
    }
    const unlimited = hasUnlimitedDopes(current);
    const currentDopes = current.dopes ?? 0;
    if (!unlimited && currentDopes < GAME_PASS_COST_DOPES) {
      return {
        ok: false,
        message: `Need ${GAME_PASS_COST_DOPES} Dopes for 30 minutes of gaming. You have ${currentDopes}. Send messages in chat to earn +10 Dopes every 10 messages!`,
        tone: 'error' as const,
      };
    }

    const saveLocalPassCache = (expiresAt: string) => {
      try {
        localStorage.setItem(`the-change-game-pass-${current.id}`, expiresAt);
      } catch {
        // Ignore storage errors
      }
    };

    const { data, error } = await supabase.rpc('purchase_game_pass');
    if (!error && data && typeof data === 'object') {
      const payload = data as {
        dopes?: number;
        game_pass_expires_at?: string;
        charged?: number;
      };
      const nextExp =
        typeof payload.game_pass_expires_at === 'string'
          ? payload.game_pass_expires_at
          : new Date(Date.now() + GAME_PASS_DURATION_MS).toISOString();
      const nextDopes =
        typeof payload.dopes === 'number' ? payload.dopes : currentDopes;
      saveLocalPassCache(nextExp);
      const nextProf: Profile = {
        ...current,
        dopes: nextDopes,
        game_pass_expires_at: nextExp,
      };
      profileRef.current = nextProf;
      setProfile(nextProf);
      return {
        ok: true,
        message: unlimited
          ? 'Owner Game Pass extended (+30 min, 0 Dopes charged)!'
          : `Game Pass unlocked for 30 minutes (-${GAME_PASS_COST_DOPES} Dopes)!`,
        tone: 'success' as const,
      };
    }

    const errMsg = error?.message || '';
    const isMissingFn =
      errMsg.toLowerCase().includes('function') ||
      errMsg.toLowerCase().includes('schema cache') ||
      errMsg.toLowerCase().includes('could not find') ||
      errMsg.toLowerCase().includes('does not exist');

    if (error && !isMissingFn) {
      return {
        ok: false,
        message: errMsg || 'Could not unlock Game Pass.',
        tone: 'error' as const,
      };
    }

    // Fallback when remote Supabase hasn't applied the game_pass_expires_at migration yet
    const nowMs = Date.now();
    const existingMs = current.game_pass_expires_at
      ? new Date(current.game_pass_expires_at).getTime()
      : 0;
    const baseMs = Number.isFinite(existingMs) && existingMs > nowMs ? existingMs : nowMs;
    const nextExp = new Date(baseMs + GAME_PASS_DURATION_MS).toISOString();
    const nextDopes = unlimited ? currentDopes : Math.max(0, currentDopes - GAME_PASS_COST_DOPES);
    saveLocalPassCache(nextExp);
    const nextProf: Profile = {
      ...current,
      dopes: nextDopes,
      game_pass_expires_at: nextExp,
    };
    profileRef.current = nextProf;
    setProfile(nextProf);
    const { error: updErr } = await supabase
      .from('profiles')
      .update({ dopes: nextDopes, game_pass_expires_at: nextExp })
      .eq('id', current.id);
    if (updErr) {
      // Persist at least the Dopes deduction when column isn't on remote Supabase yet
      await supabase.from('profiles').update({ dopes: nextDopes }).eq('id', current.id);
    }
    return {
      ok: true,
      message: unlimited
        ? 'Owner Game Pass extended (+30 min)!'
        : `Game Pass unlocked for 30 minutes (-${GAME_PASS_COST_DOPES} Dopes)!`,
      tone: 'success' as const,
    };
  }, []);

  return {
    session,
    profile,
    loading,
    ownerNeedsClaim,
    signUp,
    signIn,
    signInWithGoogle,
    claimOwnerAccess,
    signInById,
    signOut,
    uploadAvatar,
    changeUsername,
    changePassword,
    changePasswordWithCurrent,
    changeDisplayName,
    updateStatus,
    updateProfile,
    updateBannerDesign,
    updateBgDesign,
    recordMessageSentForDopes,
    setLocalDopes,
    buyOrToggleDesign,
    buyAvatarItem,
    saveAvatarConfig,
    purchaseGamePass,
    giftDopes,
    setUserRole,
    fetchAllProfiles,
  };
}

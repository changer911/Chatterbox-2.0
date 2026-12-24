import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isRealSupabaseConfig, isSupabaseSecretKey, usernameToEmail } from './chatUtils';
import { createLocalSupabase, type LocalSupabaseBundle } from './localSupabase';
import { createRemoteLiveSupabase } from './remoteSupabase';

export const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL) as string | undefined;
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) as string | undefined;

if (typeof window !== 'undefined' && isSupabaseSecretKey(supabaseAnonKey)) {
  console.warn(
    'Supabase secret/service_role key detected in browser env; using built-in database instead. Configure a public anon/publishable key in VITE_SUPABASE_ANON_KEY for direct Supabase browser auth.',
  );
}

export const isSupabaseConfigured = isRealSupabaseConfig(supabaseUrl, supabaseAnonKey);

// Native username/password authentication via Supabase is enforced globally (no Google/Firebase OAuth).
export const isFirebaseConfigured = false;

let localBundle: LocalSupabaseBundle | null = null;
let fallbackMode = false;

export function getLocalSupabaseBundle(): LocalSupabaseBundle {
  if (!localBundle) {
    localBundle =
      typeof window !== 'undefined' ? createRemoteLiveSupabase() : createLocalSupabase();
  }
  return localBundle;
}

export function isUsingDatabaseFallback(): boolean {
  return fallbackMode;
}

export function activateDatabaseFallback(): SupabaseClient {
  fallbackMode = true;
  return getLocalSupabaseBundle().client;
}

const remoteSupabaseClient: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export function getActiveDbClient(): SupabaseClient {
  if (!remoteSupabaseClient || fallbackMode) {
    return getLocalSupabaseBundle().client;
  }
  return remoteSupabaseClient;
}

export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const active = getActiveDbClient() as unknown as Record<PropertyKey, unknown>;
    const value = Reflect.get(active, prop, active);
    return typeof value === 'function' ? value.bind(active) : value;
  },
});

export const firebaseSignInWithGoogle = async () => {
  throw new Error('Google sign-in is disabled. Use username and password authentication.');
};

export const localSignInById = async (loginId: string) => {
  return getLocalSupabaseBundle().signInById(loginId);
};

export const localSignInVerifiedOwner = async (ownerToken?: string) => {
  return getLocalSupabaseBundle().signInVerifiedOwner(ownerToken);
};

export const localClaimOwnerPassword = async (password: string) => {
  return getLocalSupabaseBundle().claimOwnerPassword(password);
};

export { usernameToEmail };

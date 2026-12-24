import { cryptoRandomCode } from './security.ts';

export { MODERATORS, isModerator, displayName } from './types.ts';

export const JOIN_CODE_REGEX = /\b([A-Z0-9]{6,8})\b/g;

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@chat.local`;
}

export function friendlyAuthError(msg: string): string {
  if (msg.includes('Owner password has not been set up'))
    return 'Owner password has not been set up yet. Set an initial owner password below.';
  if (msg.includes('Owner password is already configured'))
    return 'Owner password is already configured. Please sign in normally.';
  if (msg.includes('Owner account requires'))
    return 'Owner account requires signing in with username and password.';
  if (msg.includes('reserved'))
    return 'This username is reserved. Please choose another.';
  if (msg.includes('Invalid username format'))
    return 'Username must be 2–30 characters using letters, numbers, underscores, hyphens, or dots.';
  if (msg.includes('User already registered') || msg.includes('already been registered'))
    return 'That username is already taken. Try signing in instead.';
  if (msg.includes('Invalid login ID'))
    return 'That login ID was not found. Double-check and try again.';
  if (msg.includes('Invalid login') || msg.includes('invalid credentials'))
    return 'Wrong username or password. Double-check and try again.';
  if (msg.includes('Password must be between'))
    return 'Password must be between 6 and 128 characters.';
  if (msg.includes('Password should be at least')) {
    const length = msg.match(/at least (\d+)/)?.[1];
    return `Password must be at least ${length ?? '6'} characters.`;
  }
  if (msg.includes('Password should contain'))
    return 'Password must include uppercase and lowercase letters, a number, and a symbol.';
  if (msg.includes('known to be weak') || msg.includes('weak_password'))
    return 'That password is too common. Please choose a stronger one.';
  if (msg.includes('Email address') && msg.includes('invalid'))
    return 'That username has characters that cannot be used. Try letters, numbers, and underscores only.';
  if (msg.includes('rate limit') || msg.includes('too many') || msg.includes('Too many') || msg.includes('For security purposes'))
    return 'Too many attempts. Please wait a moment and try again.';
  if (msg.includes('duplicate key') || msg.includes('already exists'))
    return 'That username is already taken. Try a different one.';
  if (msg.includes('Email not confirmed'))
    return 'Account email is not confirmed in Supabase yet. Run the SQL migration to auto-confirm @chat.local users.';
  if (msg.includes('Owner account unavailable') || msg.includes('Owner authentication failed'))
    return 'Could not sign into the owner account right now. Please try again.';
  if (msg.includes('Forbidden use of secret API key') || msg.toLowerCase().includes('secret api key in browser'))
    return 'A secret Supabase key was configured for the browser. Switching to the built-in database — replace VITE_SUPABASE_ANON_KEY with your public anon/publishable key to use Supabase.';
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('Load failed'))
    return 'Could not reach the server. Check your connection and try again.';
  if (msg.toLowerCase().includes('database') || msg.toLowerCase().includes('schema') || msg.toLowerCase().includes('relation'))
    return 'Database connection error. Switching to built-in database — please try again.';
  return msg && msg.length < 120 ? msg : 'Something went wrong. Please try again.';
}

export interface PasswordStrength {
  score: number;
  label: string;
  color: string;
}

export function getPasswordStrength(pwd: string): PasswordStrength {
  let score = 0;
  if (pwd.length >= 6) score++;
  if (pwd.length >= 10) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  const levels = [
    { label: 'Too short', color: 'bg-slate-600' },
    { label: 'Weak', color: 'bg-rose-500' },
    { label: 'Fair', color: 'bg-amber-500' },
    { label: 'Good', color: 'bg-sky-500' },
    { label: 'Strong', color: 'bg-emerald-500' },
    { label: 'Very strong', color: 'bg-emerald-400' },
  ];
  return { score, ...levels[score] };
}

export function extractJoinCodes(content: string): string[] {
  if (!content) return [];
  const matches: string[] = [];
  const regex = new RegExp(JOIN_CODE_REGEX.source, 'g');
  let m: RegExpExecArray | null;
  while ((m = regex.exec(content)) !== null) {
    matches.push(m[1]);
  }
  return matches;
}

export function generateCode(length: number): string {
  return cryptoRandomCode(length);
}

export function isSupabaseSecretKey(apiKey?: string): boolean {
  if (!apiKey) return false;
  const clean = apiKey.trim();
  if (!clean) return false;
  if (clean.startsWith('sb_secret_')) return true;
  const parts = clean.split('.');
  if (parts.length === 3) {
    try {
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const decoded =
        typeof atob === 'function'
          ? atob(padded)
          : Buffer.from(padded, 'base64').toString('utf8');
      const payload = JSON.parse(decoded) as { role?: unknown } | null;
      if (payload && typeof payload.role === 'string' && payload.role.toLowerCase() === 'service_role') {
        return true;
      }
    } catch {
      // Ignore malformed JWT; let Supabase validate normally
    }
  }
  return false;
}

export function isRealSupabaseConfig(url?: string, anonKey?: string): boolean {
  if (!url || !anonKey) return false;
  const cleanUrl = url.trim();
  const cleanKey = anonKey.trim();
  if (!cleanUrl || !cleanKey) return false;
  if (cleanUrl.includes('your-project.supabase.co') || cleanKey.includes('your-supabase-anon-key')) {
    return false;
  }
  // Never allow a Supabase secret/service_role key to be initialized in the browser
  if (isSupabaseSecretKey(cleanKey)) {
    return false;
  }
  return /^https?:\/\/.+/.test(cleanUrl);
}

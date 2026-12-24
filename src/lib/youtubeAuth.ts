export interface YouTubeAccountUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
] as const;

export function initYouTubeAuth(
  _onAuthSuccess?: (user: YouTubeAccountUser, accessToken: string) => void,
  onAuthClear?: (user: YouTubeAccountUser | null) => void,
): () => void {
  onAuthClear?.(null);
  return () => {};
}

export async function signInWithYouTube(): Promise<{
  user: YouTubeAccountUser;
  accessToken: string;
}> {
  throw new Error('Google OAuth is disabled in this app.');
}

export function getYouTubeAccessToken(): string | null {
  return null;
}

export function clearYouTubeAccessToken(): void {
  // No-op when Google OAuth is disabled
}

export function getCurrentYouTubeUser(): YouTubeAccountUser | null {
  return null;
}

export async function signOutYouTube(): Promise<void> {
  // No-op when Google OAuth is disabled
}

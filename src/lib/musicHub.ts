export type MusicProvider = 'spotify' | 'ytmusic';

export type SpotifyEntityType = 'track' | 'album' | 'playlist' | 'artist' | 'episode' | 'show';

export interface MusicItem {
  id: string;
  provider: MusicProvider;
  title: string;
  subtitle: string;
  embedUrl: string;
  shareUrl: string;
  thumbnailUrl?: string;
  spotifyType?: SpotifyEntityType;
  category?: string;
  accent?: string;
}

const SPOTIFY_ID_RE = /^[A-Za-z0-9]{22}$/;
const SPOTIFY_TYPES: SpotifyEntityType[] = ['track', 'album', 'playlist', 'artist', 'episode', 'show'];
const YT_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YT_PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{12,42}$/;

export function parseSpotifyInput(rawInput: string): { type: SpotifyEntityType; id: string } | null {
  const raw = rawInput.trim();
  if (!raw) return null;

  // spotify:track:4uLU6hMCjMI75M1A2tKUQC
  const uriMatch = /^spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]{22})$/i.exec(raw);
  if (uriMatch) {
    return {
      type: uriMatch[1].toLowerCase() as SpotifyEntityType,
      id: uriMatch[2],
    };
  }

  try {
    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase();
    if (host !== 'open.spotify.com' && host !== 'play.spotify.com') return null;

    // Handle optional /intl-xx/ prefix or /embed/
    const parts = url.pathname.split('/').filter(Boolean);
    const cleaned = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts;
    const noEmbed = cleaned[0] === 'embed' ? cleaned.slice(1) : cleaned;
    const typeCandidate = noEmbed[0]?.toLowerCase() as SpotifyEntityType | undefined;
    const idCandidate = noEmbed[1];
    if (
      typeCandidate &&
      SPOTIFY_TYPES.includes(typeCandidate) &&
      idCandidate &&
      SPOTIFY_ID_RE.test(idCandidate)
    ) {
      return { type: typeCandidate, id: idCandidate };
    }
  } catch {
    return null;
  }

  return null;
}

export function buildSpotifyEmbedUrl(type: SpotifyEntityType, id: string): string {
  return `https://open.spotify.com/embed/${type}/${encodeURIComponent(id)}?utm_source=generator&theme=0`;
}

export function buildSpotifyShareUrl(type: SpotifyEntityType, id: string): string {
  return `https://open.spotify.com/${type}/${encodeURIComponent(id)}`;
}

export function parseYouTubeMusicInput(
  rawInput: string,
): { kind: 'video'; id: string } | { kind: 'playlist'; id: string } | null {
  const raw = rawInput.trim();
  if (!raw) return null;

  if (YT_VIDEO_ID_RE.test(raw)) {
    return { kind: 'video', id: raw };
  }

  try {
    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (
      host !== 'youtube.com' &&
      host !== 'music.youtube.com' &&
      host !== 'm.youtube.com' &&
      host !== 'youtu.be' &&
      host !== 'youtube-nocookie.com'
    ) {
      return null;
    }

    if (host === 'youtu.be') {
      const vid = url.pathname.split('/').filter(Boolean)[0];
      if (vid && YT_VIDEO_ID_RE.test(vid)) return { kind: 'video', id: vid };
      return null;
    }

    const vParam = url.searchParams.get('v');
    if (vParam && YT_VIDEO_ID_RE.test(vParam)) {
      return { kind: 'video', id: vParam };
    }

    const listParam = url.searchParams.get('list');
    if (listParam && YT_PLAYLIST_ID_RE.test(listParam)) {
      return { kind: 'playlist', id: listParam };
    }

    const parts = url.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1] && YT_VIDEO_ID_RE.test(parts[1])) {
      return { kind: 'video', id: parts[1] };
    }
  } catch {
    return null;
  }

  return null;
}

export function buildYouTubeEmbedUrl(target: { kind: 'video'; id: string } | { kind: 'playlist'; id: string }): string {
  if (target.kind === 'playlist') {
    return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(target.id)}&autoplay=1&rel=0`;
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(target.id)}?autoplay=1&rel=0`;
}

export function parseAnyMusicLink(rawInput: string): MusicItem | null {
  const sp = parseSpotifyInput(rawInput);
  if (sp) {
    return {
      id: `sp:${sp.type}:${sp.id}`,
      provider: 'spotify',
      title: `Spotify ${sp.type.charAt(0).toUpperCase() + sp.type.slice(1)}`,
      subtitle: 'Loaded from Spotify link',
      spotifyType: sp.type,
      embedUrl: buildSpotifyEmbedUrl(sp.type, sp.id),
      shareUrl: buildSpotifyShareUrl(sp.type, sp.id),
      accent: '#1db954',
    };
  }

  const yt = parseYouTubeMusicInput(rawInput);
  if (yt) {
    return {
      id: `yt:${yt.kind}:${yt.id}`,
      provider: 'ytmusic',
      title: yt.kind === 'playlist' ? 'YouTube Music Playlist' : 'YouTube Music Track',
      subtitle: 'Loaded from YouTube Music link',
      embedUrl: buildYouTubeEmbedUrl(yt),
      shareUrl:
        yt.kind === 'playlist'
          ? `https://music.youtube.com/playlist?list=${encodeURIComponent(yt.id)}`
          : `https://music.youtube.com/watch?v=${encodeURIComponent(yt.id)}`,
      thumbnailUrl:
        yt.kind === 'video' ? `https://i.ytimg.com/vi/${encodeURIComponent(yt.id)}/hqdefault.jpg` : undefined,
      accent: '#ff4e45',
    };
  }

  return null;
}

export const CURATED_SPOTIFY_ITEMS: MusicItem[] = [
  {
    id: 'sp:playlist:37i9dQZF1DWWQRwui0ExPn',
    provider: 'spotify',
    title: 'lofi beats',
    subtitle: 'Chill beats to focus, study & chat',
    spotifyType: 'playlist',
    category: 'Focus',
    embedUrl: buildSpotifyEmbedUrl('playlist', '37i9dQZF1DWWQRwui0ExPn'),
    shareUrl: buildSpotifyShareUrl('playlist', '37i9dQZF1DWWQRwui0ExPn'),
    accent: '#1db954',
  },
  {
    id: 'sp:playlist:37i9dQZF1DXcBWIGoYBM5M',
    provider: 'spotify',
    title: "Today's Top Hits",
    subtitle: 'Biggest tracks right now on Spotify',
    spotifyType: 'playlist',
    category: 'Popular',
    embedUrl: buildSpotifyEmbedUrl('playlist', '37i9dQZF1DXcBWIGoYBM5M'),
    shareUrl: buildSpotifyShareUrl('playlist', '37i9dQZF1DXcBWIGoYBM5M'),
    accent: '#22c55e',
  },
  {
    id: 'sp:playlist:37i9dQZF1DX0XUsuxWHRQd',
    provider: 'spotify',
    title: 'RapCaviar',
    subtitle: 'High-energy hip-hop & bangers',
    spotifyType: 'playlist',
    category: 'Hype',
    embedUrl: buildSpotifyEmbedUrl('playlist', '37i9dQZF1DX0XUsuxWHRQd'),
    shareUrl: buildSpotifyShareUrl('playlist', '37i9dQZF1DX0XUsuxWHRQd'),
    accent: '#a855f7',
  },
  {
    id: 'sp:playlist:37i9dQZF1DXdLEN7aqioXM',
    provider: 'spotify',
    title: 'Synthwave Night Drive',
    subtitle: 'Retro neon synths & late-night vibes',
    spotifyType: 'playlist',
    category: 'Synthwave',
    embedUrl: buildSpotifyEmbedUrl('playlist', '37i9dQZF1DXdLEN7aqioXM'),
    shareUrl: buildSpotifyShareUrl('playlist', '37i9dQZF1DXdLEN7aqioXM'),
    accent: '#ec4899',
  },
  {
    id: 'sp:playlist:37i9dQZF1DX4sWSpwq3LiO',
    provider: 'spotify',
    title: 'Peaceful Piano',
    subtitle: 'Calm keys for late-night DMs',
    spotifyType: 'playlist',
    category: 'Chill',
    embedUrl: buildSpotifyEmbedUrl('playlist', '37i9dQZF1DX4sWSpwq3LiO'),
    shareUrl: buildSpotifyShareUrl('playlist', '37i9dQZF1DX4sWSpwq3LiO'),
    accent: '#38bdf8',
  },
  {
    id: 'sp:playlist:37i9dQZF1DX2sUQwD7tbmL',
    provider: 'spotify',
    title: 'Feel-Good Indie',
    subtitle: 'Upbeat indie grooves for the squad',
    spotifyType: 'playlist',
    category: 'Vibes',
    embedUrl: buildSpotifyEmbedUrl('playlist', '37i9dQZF1DX2sUQwD7tbmL'),
    shareUrl: buildSpotifyShareUrl('playlist', '37i9dQZF1DX2sUQwD7tbmL'),
    accent: '#f59e0b',
  },
];

export const CURATED_YTMUSIC_ITEMS: MusicItem[] = [
  {
    id: 'yt:video:jfKfPfyJRdk',
    provider: 'ytmusic',
    title: 'lofi hip hop radio',
    subtitle: 'Lofi Girl · Live beats to relax/study to',
    category: 'Focus',
    embedUrl: buildYouTubeEmbedUrl({ kind: 'video', id: 'jfKfPfyJRdk' }),
    shareUrl: 'https://music.youtube.com/watch?v=jfKfPfyJRdk',
    thumbnailUrl: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
    accent: '#ff4e45',
  },
  {
    id: 'yt:video:4xDzrJKXOOY',
    provider: 'ytmusic',
    title: 'synthwave radio',
    subtitle: 'Lofi Girl · Beats to chill/game to',
    category: 'Gaming',
    embedUrl: buildYouTubeEmbedUrl({ kind: 'video', id: '4xDzrJKXOOY' }),
    shareUrl: 'https://music.youtube.com/watch?v=4xDzrJKXOOY',
    thumbnailUrl: 'https://i.ytimg.com/vi/4xDzrJKXOOY/hqdefault.jpg',
    accent: '#a855f7',
  },
  {
    id: 'yt:video:5qap5aO4i9A',
    provider: 'ytmusic',
    title: 'Chillhop Essentials',
    subtitle: 'Smooth instrumental grooves',
    category: 'Chill',
    embedUrl: buildYouTubeEmbedUrl({ kind: 'video', id: '5qap5aO4i9A' }),
    shareUrl: 'https://music.youtube.com/watch?v=5qap5aO4i9A',
    thumbnailUrl: 'https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg',
    accent: '#38bdf8',
  },
  {
    id: 'yt:video:DWcJFNfaw9c',
    provider: 'ytmusic',
    title: 'Late Night Ambient Mix',
    subtitle: 'Warm atmospheric background music',
    category: 'Focus',
    embedUrl: buildYouTubeEmbedUrl({ kind: 'video', id: 'DWcJFNfaw9c' }),
    shareUrl: 'https://music.youtube.com/watch?v=DWcJFNfaw9c',
    thumbnailUrl: 'https://i.ytimg.com/vi/DWcJFNfaw9c/hqdefault.jpg',
    accent: '#4ade80',
  },
  {
    id: 'yt:video:7NOSDKb0HlU',
    provider: 'ytmusic',
    title: 'Lo-Fi Study Session',
    subtitle: 'Mellow beats & warm vinyl crackle',
    category: 'Focus',
    embedUrl: buildYouTubeEmbedUrl({ kind: 'video', id: '7NOSDKb0HlU' }),
    shareUrl: 'https://music.youtube.com/watch?v=7NOSDKb0HlU',
    thumbnailUrl: 'https://i.ytimg.com/vi/7NOSDKb0HlU/hqdefault.jpg',
    accent: '#fbbf24',
  },
  {
    id: 'yt:video:MVPTGNGiI-4',
    provider: 'ytmusic',
    title: 'Electronic Gaming Mix',
    subtitle: 'Fast-paced beats for clutch rounds',
    category: 'Gaming',
    embedUrl: buildYouTubeEmbedUrl({ kind: 'video', id: 'MVPTGNGiI-4' }),
    shareUrl: 'https://music.youtube.com/watch?v=MVPTGNGiI-4',
    thumbnailUrl: 'https://i.ytimg.com/vi/MVPTGNGiI-4/hqdefault.jpg',
    accent: '#f43f5e',
  },
];

export const SAVED_MUSIC_STORAGE_KEY = 'the_change_saved_music_v1';

export function loadSavedMusic(): MusicItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_MUSIC_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MusicItem =>
        Boolean(
          item &&
            typeof item.id === 'string' &&
            (item.provider === 'spotify' || item.provider === 'ytmusic') &&
            typeof item.title === 'string' &&
            typeof item.embedUrl === 'string' &&
            (item.embedUrl.startsWith('https://open.spotify.com/embed/') ||
              item.embedUrl.startsWith('https://www.youtube-nocookie.com/embed/')),
        ),
    );
  } catch {
    return [];
  }
}

export function saveMusicList(items: MusicItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_MUSIC_STORAGE_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // Ignore storage quota errors
  }
}

import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Disc3,
  ExternalLink,
  Heart,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  Music2,
  Play,
  Search,
  Share2,
  X,
} from 'lucide-react';
import {
  CURATED_SPOTIFY_ITEMS,
  CURATED_YTMUSIC_ITEMS,
  parseAnyMusicLink,
  type MusicItem,
  type MusicProvider,
} from '@/lib/musicHub';

interface MusicHubViewProps {
  currentTrack: MusicItem | null;
  savedTracks: MusicItem[];
  onPlayTrack: (item: MusicItem) => void;
  onToggleSave: (item: MusicItem) => void;
  onShareToChat?: (item: MusicItem) => Promise<void>;
  onMinimizeToChat: () => void;
  onCloseTrack: () => void;
  embedded?: boolean;
}

type HubTab = MusicProvider | 'saved';

export function MusicHubView({
  currentTrack,
  savedTracks,
  onPlayTrack,
  onToggleSave,
  onShareToChat,
  onMinimizeToChat,
  onCloseTrack,
  embedded = false,
}: MusicHubViewProps) {
  const [tab, setTab] = useState<HubTab>(currentTrack?.provider ?? 'spotify');
  const [inputValue, setInputValue] = useState('');
  const [searchResults, setSearchResults] = useState<MusicItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const savedIds = new Set(savedTracks.map((t) => t.id));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const raw = inputValue.trim();
    if (!raw) return;
    setError(null);

    // 1. Check if user pasted a direct Spotify or YouTube Music link / URI
    const parsed = parseAnyMusicLink(raw);
    if (parsed) {
      setLoading(true);
      try {
        const res = await fetch(`/api/music/resolve?url=${encodeURIComponent(parsed.shareUrl)}`);
        if (res.ok) {
          const meta = (await res.json()) as {
            title?: string | null;
            subtitle?: string | null;
            thumbnailUrl?: string | null;
          };
          const enriched: MusicItem = {
            ...parsed,
            title: meta.title || parsed.title,
            subtitle: meta.subtitle || parsed.subtitle,
            thumbnailUrl: meta.thumbnailUrl || parsed.thumbnailUrl,
          };
          setTab(enriched.provider);
          onPlayTrack(enriched);
          setInputValue('');
          return;
        }
      } catch {
        // Fallback to parsed metadata without oEmbed
      } finally {
        setLoading(false);
      }
      setTab(parsed.provider);
      onPlayTrack(parsed);
      setInputValue('');
      return;
    }

    // 2. Otherwise search YouTube Music live
    setLoading(true);
    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(raw)}`);
      const body = (await res.json().catch(() => ({}))) as {
        items?: MusicItem[];
        error?: string;
      };
      if (!res.ok) {
        setError(body.error || 'Could not search music right now.');
        return;
      }
      const items = Array.isArray(body.items) ? body.items : [];
      setSearchResults(items);
      setTab('ytmusic');
      if (items.length === 0) {
        setError('No tracks found. Try another song name or paste a Spotify / YouTube Music link.');
      }
    } catch {
      setError('Could not reach music search. Paste a direct Spotify or YouTube Music link instead.');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async (item: MusicItem) => {
    if (!onShareToChat) return;
    try {
      await onShareToChat(item);
      setShareNote(`Shared "${item.title}" to chat`);
      window.setTimeout(() => setShareNote(null), 2400);
    } catch {
      setError('Open a chat room first to share a track.');
    }
  };

  const visibleList: MusicItem[] =
    tab === 'spotify'
      ? CURATED_SPOTIFY_ITEMS
      : tab === 'saved'
        ? savedTracks
        : searchResults.length > 0
          ? searchResults
          : CURATED_YTMUSIC_ITEMS;

  return (
    <div
      data-testid="music-hub-view"
      className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden ${embedded ? '' : 'ios-liquid-panel rounded-none md:rounded-2xl border-0 md:border border-emerald-400/25'}`}
      style={{
        background:
          'linear-gradient(155deg, rgba(10, 26, 20, 0.94) 0%, rgba(12, 20, 32, 0.92) 55%, rgba(20, 14, 34, 0.94) 100%)',
      }}
    >
      {/* Header */}
      <header className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          {!embedded && (
            <button
              type="button"
              onClick={onMinimizeToChat}
              className="h-9 px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-[#eef5ec] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Chat</span>
            </button>
          )}
          <div>
            <h1 className="text-base sm:text-lg font-black text-[#eef5ec] flex items-center gap-2">
              <Music2 className="w-4 h-4 text-[#1db954]" />
              <span>Music Hub</span>
            </h1>
            <p className="text-[11px] text-[#9cb8a2]">Spotify &amp; YouTube Music — keeps playing while you chat</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/35 border border-white/10">
          <button
            type="button"
            onClick={() => setTab('spotify')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'spotify' ? 'bg-[#1db954] text-[#08150c]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Spotify
          </button>
          <button
            type="button"
            onClick={() => setTab('ytmusic')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'ytmusic' ? 'bg-[#ff4e45] text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            YT Music
          </button>
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'saved' ? 'bg-purple-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Saved ({savedTracks.length})
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 min-h-0">
        {/* Search / Paste Link Bar */}
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            {inputValue.includes('http') || inputValue.startsWith('spotify:') ? (
              <Link2 className="w-4 h-4 text-emerald-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
            ) : (
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            )}
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search YouTube Music or paste any Spotify / YT Music link..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-black/40 border border-white/15 focus:border-emerald-400/60 focus:outline-none text-sm text-[#eef5ec] placeholder:text-slate-400"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !inputValue.trim()}
            className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-55 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>{inputValue.includes('http') || inputValue.startsWith('spotify:') ? 'Play Link' : 'Search'}</span>
          </button>
        </form>

        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs">
            {error}
          </div>
        )}
        {shareNote && (
          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
            {shareNote}
          </div>
        )}

        {/* Active Player Stage */}
        {currentTrack && (
          <div className="rounded-2xl bg-black/40 border border-white/15 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Disc3 className="w-5 h-5 shrink-0" style={{ color: currentTrack.accent || '#1db954' }} />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{currentTrack.title}</p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {currentTrack.provider === 'spotify' ? 'Spotify' : 'YouTube Music'} · {currentTrack.subtitle}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleSave(currentTrack)}
                  className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    savedIds.has(currentTrack.id)
                      ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                      : 'bg-white/8 border-white/15 text-slate-200 hover:text-white'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${savedIds.has(currentTrack.id) ? 'fill-current' : ''}`} />
                  <span className="hidden sm:inline">{savedIds.has(currentTrack.id) ? 'Saved' : 'Save'}</span>
                </button>
                {onShareToChat && (
                  <button
                    type="button"
                    onClick={() => handleShare(currentTrack)}
                    className="h-8 px-2.5 rounded-lg bg-emerald-600/85 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Share</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onMinimizeToChat}
                  title="Keep playing while chatting"
                  className="h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Mini</span>
                </button>
                <a
                  href={currentTrack.shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 w-8 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 flex items-center justify-center"
                  title="Open in app"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={onCloseTrack}
                  title="Stop & close player"
                  className="h-8 w-8 rounded-lg bg-white/8 hover:bg-rose-500/30 border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {currentTrack.provider === 'spotify' ? (
              <iframe
                key={currentTrack.id}
                src={currentTrack.embedUrl}
                title={currentTrack.title}
                width="100%"
                height={currentTrack.spotifyType === 'track' ? 152 : 352}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                className="rounded-xl border-0 w-full bg-black/50"
              />
            ) : (
              <div className="aspect-video max-h-[380px] w-full rounded-xl overflow-hidden bg-black">
                <iframe
                  key={currentTrack.id}
                  src={currentTrack.embedUrl}
                  title={currentTrack.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            )}
          </div>
        )}

        {/* Curated / Search Results Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#9cb8a2]">
              {tab === 'spotify'
                ? 'Featured Spotify Playlists'
                : tab === 'saved'
                  ? 'Your Saved Tracks & Playlists'
                  : searchResults.length > 0
                    ? `YouTube Music Search Results (${searchResults.length})`
                    : 'Featured YouTube Music Stations'}
            </h2>
            {tab === 'ytmusic' && searchResults.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchResults([])}
                className="text-[11px] font-semibold text-emerald-300 hover:underline cursor-pointer"
              >
                Show featured
              </button>
            )}
          </div>

          {visibleList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-slate-400">
              No saved tracks yet. Click the heart icon on any Spotify or YouTube Music track to save it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {visibleList.map((item) => {
                const isPlaying = currentTrack?.id === item.id;
                const isSaved = savedIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl p-3 border transition-colors flex flex-col gap-2.5 ${
                      isPlaying
                        ? 'bg-emerald-500/15 border-emerald-400/60'
                        : 'bg-white/5 hover:bg-white/10 border-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayTrack(item)}
                      className="flex items-center gap-3 text-left w-full cursor-pointer min-w-0"
                    >
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="w-12 h-12 rounded-lg object-cover shrink-0 bg-black/40"
                          loading="lazy"
                        />
                      ) : (
                        <div
                          className="w-12 h-12 rounded-lg shrink-0 flex items-center justify-center"
                          style={{ backgroundColor: item.accent || '#1db954' }}
                        >
                          <Music2 className="w-5 h-5 text-black/85" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#eef5ec] truncate">{item.title}</p>
                        <p className="text-[11px] text-[#9cb8a2] truncate">{item.subtitle}</p>
                      </div>
                    </button>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                      <span
                        className="text-[10px] font-extrabold uppercase tracking-wide"
                        style={{ color: item.provider === 'spotify' ? '#4ade80' : '#fb7185' }}
                      >
                        {item.provider === 'spotify' ? 'Spotify' : 'YT Music'}
                        {item.category ? ` · ${item.category}` : ''}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleSave(item)}
                          className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                            isSaved ? 'text-rose-400' : 'text-slate-400 hover:text-white'
                          }`}
                          aria-label={isSaved ? 'Remove from saved' : 'Save track'}
                        >
                          <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                        {onShareToChat && (
                          <button
                            type="button"
                            onClick={() => handleShare(item)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 cursor-pointer transition-colors"
                            aria-label="Share to chat"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface MiniMusicDockProps {
  track: MusicItem;
  onExpand: () => void;
  onClose: () => void;
}

export function MiniMusicDock({ track, onExpand, onClose }: MiniMusicDockProps) {
  return (
    <div
      data-testid="music-mini-dock"
      className="fixed bottom-4 right-4 z-40 w-[min(320px,92vw)] rounded-2xl border border-emerald-400/35 bg-[#0b1913]/96 shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <Disc3 className="w-4 h-4 shrink-0" style={{ color: track.accent || '#1db954' }} />
          <p className="text-xs font-bold text-white truncate">{track.title}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onExpand}
            title="Expand Music Hub"
            className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close music player"
            className="p-1 rounded-md text-slate-300 hover:text-rose-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {track.provider === 'spotify' ? (
        <iframe
          key={`mini-${track.id}`}
          src={track.embedUrl}
          title={track.title}
          width="100%"
          height={80}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          className="border-0 w-full block bg-black"
        />
      ) : (
        <iframe
          key={`mini-${track.id}`}
          src={track.embedUrl}
          title={track.title}
          width="100%"
          height={150}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          className="border-0 w-full block bg-black"
        />
      )}
    </div>
  );
}

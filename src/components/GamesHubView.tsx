import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Code2,
  Coins,
  Gamepad2,
  Heart,
  LayoutGrid,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  Rows3,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  AI_GAME_IDEAS,
  BUILTIN_GAMES,
  GAME_CATEGORIES,
  GAME_PASS_COST_DOPES,
  GAME_PASS_DURATION_MINUTES,
  MAKER_TEMPLATES,
  getGamePassRemainingMs,
  toUnifiedBuiltin,
  toUnifiedCommunity,
  type CommunityGame,
  type GameCategory,
  type UnifiedGame,
} from '@/lib/gameCatalog';
import { supabase } from '@/lib/supabase';

interface GamesHubViewProps {
  userId: string;
  isOwnerUser?: boolean;
  dopes?: number;
  gamePassExpiresAt?: string | null;
  onPurchaseGamePass?: () => Promise<{ ok: boolean; message: string; tone: 'success' | 'error' }>;
  activeRoomName?: string | null;
  onShareTextToChat?: (text: string) => Promise<void>;
  onBackToChat: () => void;
  embedded?: boolean;
}

function formatPassTime(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

type HubTab = 'discover' | 'maker' | 'uploads';
type SourceFilter = 'all' | 'builtin' | 'community';
type ViewMode = 'scroll' | 'grid';

async function getAuthHeader(): Promise<Record<string, string>> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      return { Authorization: `Bearer ${token}` };
    }
  } catch {
    // Fallback without header
  }
  return {};
}

export function GamesHubView({
  userId,
  isOwnerUser = false,
  dopes = 0,
  gamePassExpiresAt = null,
  onPurchaseGamePass,
  activeRoomName,
  onShareTextToChat,
  onBackToChat,
  embedded = false,
}: GamesHubViewProps) {
  const [tab, setTab] = useState<HubTab>('discover');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<GameCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('scroll');

  const [communityGames, setCommunityGames] = useState<CommunityGame[]>([]);
  const [loadingCommunity, setLoadingCommunity] = useState(false);

  const [activeGame, setActiveGame] = useState<UnifiedGame | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [expandedPlayer, setExpandedPlayer] = useState(false);

  // Game Pass state (10 Dopes for 30 minutes; owners exempt)
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pendingGame, setPendingGame] = useState<UnifiedGame | null>(null);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [buyingPass, setBuyingPass] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remainingMs = getGamePassRemainingMs(gamePassExpiresAt, nowMs);
  const hasActivePass = isOwnerUser || remainingMs > 0;

  // Game Maker state
  const [makerTitle, setMakerTitle] = useState(MAKER_TEMPLATES[0].title);
  const [makerDesc, setMakerDesc] = useState(MAKER_TEMPLATES[0].description);
  const [makerCategory, setMakerCategory] = useState<GameCategory>(MAKER_TEMPLATES[0].category);
  const [makerCode, setMakerCode] = useState(MAKER_TEMPLATES[0].code);
  const [previewCode, setPreviewCode] = useState(MAKER_TEMPLATES[0].code);
  const [previewKey, setPreviewKey] = useState(0);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBuilding, setAiBuilding] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    setError(null);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  const loadCommunityGames = useCallback(async () => {
    setLoadingCommunity(true);
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/games/community', { headers });
      if (!res.ok) return;
      const body = (await res.json()) as { games?: CommunityGame[] };
      setCommunityGames(Array.isArray(body.games) ? body.games : []);
    } catch {
      // Ignore silent load error
    } finally {
      setLoadingCommunity(false);
    }
  }, []);

  useEffect(() => {
    void loadCommunityGames();
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, [loadCommunityGames]);

  const allGames = useMemo<UnifiedGame[]>(() => {
    const builtins = BUILTIN_GAMES.map(toUnifiedBuiltin);
    const comm = communityGames.map(toUnifiedCommunity);
    return [...comm, ...builtins];
  }, [communityGames]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allGames.filter((g) => {
      if (sourceFilter === 'builtin' && g.source !== 'builtin') return false;
      if (sourceFilter === 'community' && g.source !== 'community') return false;
      if (categoryFilter !== 'All' && g.category !== categoryFilter) return false;
      if (q) {
        const hay = `${g.title} ${g.description} ${g.category} ${g.creatorName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allGames, sourceFilter, categoryFilter, searchQuery]);

  const myUploads = useMemo(
    () => communityGames.filter((g) => g.creatorId === userId),
    [communityGames, userId],
  );

  const openGamePlayer = async (game: UnifiedGame) => {
    setActiveGame(game);
    setPlayKey((k) => k + 1);
    setExpandedPlayer(false);
    if (game.source === 'community') {
      try {
        const res = await fetch(`/api/games/community/${encodeURIComponent(game.id)}/play`, {
          method: 'POST',
        });
        if (res.ok) {
          const data = (await res.json()) as { plays?: number };
          if (typeof data.plays === 'number') {
            setCommunityGames((prev) =>
              prev.map((cg) => (cg.id === game.id ? { ...cg, plays: data.plays! } : cg)),
            );
          }
        }
      } catch {
        // Non-blocking
      }
    }
  };

  const launchGame = async (game: UnifiedGame) => {
    if (!hasActivePass) {
      setPendingGame(game);
      setPassError(null);
      setUnlockModalOpen(true);
      return;
    }
    await openGamePlayer(game);
  };

  const handleConfirmPurchasePass = async (launchPending = true) => {
    if (!onPurchaseGamePass) return;
    setBuyingPass(true);
    setPassError(null);
    try {
      const res = await onPurchaseGamePass();
      if (!res.ok) {
        setPassError(res.message);
        return;
      }
      flashNotice(res.message);
      setUnlockModalOpen(false);
      const next = pendingGame;
      setPendingGame(null);
      setNowMs(Date.now());
      if (launchPending && next) {
        await openGamePlayer(next);
      }
    } finally {
      setBuyingPass(false);
    }
  };

  const handleToggleLike = async (game: UnifiedGame) => {
    if (game.source !== 'community') return;
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`/api/games/community/${encodeURIComponent(game.id)}/like`, {
        method: 'POST',
        headers,
      });
      const body = (await res.json().catch(() => ({}))) as {
        likeCount?: number;
        likedByMe?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setError(body.error || 'Could not like game.');
        return;
      }
      setCommunityGames((prev) =>
        prev.map((cg) =>
          cg.id === game.id
            ? {
                ...cg,
                likeCount: body.likeCount ?? cg.likeCount,
                likedByMe: body.likedByMe ?? cg.likedByMe,
              }
            : cg,
        ),
      );
    } catch {
      setError('Network error while liking game.');
    }
  };

  const handleDeleteCommunityGame = async (gameId: string) => {
    try {
      const headers = await getAuthHeader();
      const res = await fetch(`/api/games/community/${encodeURIComponent(gameId)}`, {
        method: 'DELETE',
        headers,
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error || 'Could not delete game.');
        return;
      }
      setCommunityGames((prev) => prev.filter((cg) => cg.id !== gameId));
      if (activeGame?.id === gameId) setActiveGame(null);
      flashNotice('Game deleted.');
    } catch {
      setError('Could not delete game right now.');
    }
  };

  const handleRemixInMaker = (game: UnifiedGame) => {
    setMakerTitle(`${game.title} Remix`.slice(0, 60));
    setMakerDesc(game.description);
    setMakerCategory(game.category);
    setMakerCode(game.code);
    setPreviewCode(game.code);
    setPreviewKey((k) => k + 1);
    setActiveGame(null);
    setTab('maker');
    flashNotice(`Loaded "${game.title}" into Game Maker!`);
  };

  const handleAiBuild = async (mode: 'create' | 'modify') => {
    const cleanPrompt = aiPrompt.trim();
    if (!cleanPrompt) {
      setError('Type a game idea or change request for the AI first.');
      return;
    }
    setAiBuilding(true);
    setError(null);
    try {
      const res = await fetch('/api/games/ai-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: cleanPrompt,
          mode,
          currentCode: mode === 'modify' ? makerCode : undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        title?: string;
        description?: string;
        category?: GameCategory;
        code?: string;
        error?: string;
      };
      if (!res.ok || !body.code) {
        setError(body.error || 'AI Game Builder could not generate a game right now.');
        return;
      }
      if (mode === 'create' && body.title) setMakerTitle(body.title);
      if (body.description) setMakerDesc(body.description);
      if (body.category && GAME_CATEGORIES.includes(body.category)) {
        setMakerCategory(body.category);
      }
      setMakerCode(body.code);
      setPreviewCode(body.code);
      setPreviewKey((k) => k + 1);
      setAiPrompt('');
      flashNotice(
        mode === 'modify'
          ? 'AI updated your game! Try it in the live preview.'
          : `AI built "${body.title || 'your game'}"! Hit Play or Upload.`,
      );
    } catch {
      setError('Could not reach the AI Game Builder.');
    } finally {
      setAiBuilding(false);
    }
  };

  const handlePublish = async () => {
    if (makerTitle.trim().length < 2) {
      setError('Enter a game title (at least 2 characters) before uploading.');
      return;
    }
    if (makerCode.trim().length < 20) {
      setError('Add or generate playable game code before uploading.');
      return;
    }
    setPublishing(true);
    setError(null);
    try {
      const headers = await getAuthHeader();
      const res = await fetch('/api/games/community', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          title: makerTitle.trim(),
          description: makerDesc.trim(),
          category: makerCategory,
          code: makerCode,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        game?: CommunityGame;
        error?: string;
      };
      if (!res.ok || !body.game) {
        setError(body.error || 'Could not upload game.');
        return;
      }
      setCommunityGames((prev) => [body.game!, ...prev]);
      flashNotice(`Uploaded "${body.game.title}" to the Community Arcade!`);
      setTab('discover');
      setSourceFilter('community');
    } catch {
      setError('Could not upload game right now.');
    } finally {
      setPublishing(false);
    }
  };

  const handleShareGame = async (game: UnifiedGame) => {
    if (!onShareTextToChat) return;
    try {
      const tag = game.source === 'community' ? 'Community Game' : 'Built-In Arcade Game';
      await onShareTextToChat(
        `${game.emoji} Try playing **${game.title}** (${tag} · ${game.category}) — ${game.description}`,
      );
      flashNotice(`Shared "${game.title}" to ${activeRoomName || 'chat'}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Open a chat room first to share.');
    }
  };

  return (
    <div
      data-testid="games-hub-view"
      className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden ${embedded ? '' : 'ios-liquid-panel rounded-none md:rounded-2xl border-0 md:border border-lime-400/25'}`}
      style={{
        background:
          'linear-gradient(155deg, rgba(9, 22, 16, 0.95) 0%, rgba(10, 18, 28, 0.94) 55%, rgba(22, 13, 32, 0.95) 100%)',
      }}
    >
      {/* Header */}
      <header className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          {!embedded && (
            <button
              type="button"
              onClick={onBackToChat}
              className="h-9 px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-[#eef5ec] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Chat</span>
            </button>
          )}
          <div>
            <h1 className="text-base sm:text-lg font-black text-[#eef5ec] flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-[#9CFC33]" />
              <span>Game Arcade &amp; Maker</span>
            </h1>
            <p className="text-[11px] text-[#9cb8a2]">
              {BUILTIN_GAMES.length} built-in games · {communityGames.length} community uploads · AI Game Builder
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Game Pass Status Pill */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/40 border border-amber-400/30 text-xs">
            {isOwnerUser ? (
              <span className="inline-flex items-center gap-1.5 text-amber-200 font-bold">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>Unlimited (Owner)</span>
              </span>
            ) : remainingMs > 0 ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-bold tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatPassTime(remainingMs)} left</span>
                </span>
                {onPurchaseGamePass && (
                  <button
                    type="button"
                    disabled={buyingPass}
                    onClick={() => void handleConfirmPurchasePass(false)}
                    className="px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 text-[10px] font-extrabold cursor-pointer disabled:opacity-50"
                    title={`Add ${GAME_PASS_DURATION_MINUTES} more minutes for ${GAME_PASS_COST_DOPES} Dopes`}
                  >
                    +30m ({GAME_PASS_COST_DOPES} Dopes)
                  </button>
                )}
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 text-amber-200 font-bold">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {GAME_PASS_COST_DOPES} Dopes / {GAME_PASS_DURATION_MINUTES}m
                  </span>
                </span>
                {onPurchaseGamePass && (
                  <button
                    type="button"
                    onClick={() => {
                      setPendingGame(null);
                      setPassError(null);
                      setUnlockModalOpen(true);
                    }}
                    className="px-2 py-0.5 rounded-md bg-amber-400 hover:bg-amber-300 text-[#1b1302] text-[10px] font-black cursor-pointer"
                  >
                    Unlock
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/35 border border-white/10">
            <button
              type="button"
              onClick={() => setTab('discover')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'discover' ? 'bg-[#9CFC33] text-[#07130a]' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Scroll &amp; Play</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('maker')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'maker' ? 'bg-purple-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Game Maker AI</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('uploads')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'uploads' ? 'bg-sky-400 text-[#061522]' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>My Uploads ({myUploads.length})</span>
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2 rounded-xl bg-emerald-500/18 border border-emerald-400/40 text-emerald-200 text-xs font-semibold shrink-0">
          {notice}
        </div>
      )}
      {error && (
        <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2 rounded-xl bg-rose-500/18 border border-rose-400/40 text-rose-200 text-xs shrink-0 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: SCROLL & PLAY DISCOVERY */}
      {tab === 'discover' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Controls Strip */}
          <div className="px-4 sm:px-6 py-3 border-b border-white/10 space-y-2.5 shrink-0 bg-black/15">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search 20+ games..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl bg-black/40 border border-white/15 focus:border-[#9CFC33]/60 focus:outline-none text-xs text-white placeholder:text-slate-400"
                />
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/40 border border-white/10">
                {(
                  [
                    ['all', `All (${allGames.length})`],
                    ['builtin', `Built-In (${BUILTIN_GAMES.length})`],
                    ['community', `Community (${communityGames.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSourceFilter(key)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      sourceFilter === key ? 'bg-white/18 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/40 border border-white/10">
                <button
                  type="button"
                  onClick={() => setViewMode('scroll')}
                  title="Scroll Feed View"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    viewMode === 'scroll' ? 'bg-[#9CFC33] text-[#07130a]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Rows3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  title="Grid View"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    viewMode === 'grid' ? 'bg-[#9CFC33] text-[#07130a]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(['All', ...GAME_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 cursor-pointer transition-colors ${
                    categoryFilter === cat
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Games Feed / Grid */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 min-h-0">
            {loadingCommunity && communityGames.length === 0 && sourceFilter === 'community' ? (
              <div className="py-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading community games…
              </div>
            ) : filteredGames.length === 0 ? (
              <div className="max-w-md mx-auto py-12 text-center space-y-3 rounded-2xl border border-dashed border-white/15 p-6">
                <p className="text-sm font-bold text-white">No games match this filter yet.</p>
                <p className="text-xs text-slate-400">
                  Be the first to build and upload one in the AI Game Maker!
                </p>
                <button
                  type="button"
                  onClick={() => setTab('maker')}
                  className="h-9 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Open Game Maker AI</span>
                </button>
              </div>
            ) : viewMode === 'scroll' ? (
              <div className="max-w-2xl mx-auto space-y-4 pb-6">
                {filteredGames.map((game) => (
                  <article
                    key={game.id}
                    className="rounded-2xl border border-white/12 bg-black/35 overflow-hidden hover:border-white/25 transition-colors"
                  >
                    <div
                      className="px-5 py-6 flex items-center justify-between gap-4 border-b border-white/10"
                      style={{
                        background: `linear-gradient(125deg, ${game.accent}26 0%, rgba(7,19,13,0.92) 68%)`,
                      }}
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div
                          className="w-16 h-16 rounded-2xl flex items-center justify-center text-4xl shrink-0 border border-white/15 shadow-lg"
                          style={{ backgroundColor: `${game.accent}22` }}
                        >
                          {game.emoji}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-black text-white truncate">{game.title}</h2>
                            <span
                              className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                              style={{
                                color: game.accent,
                                borderColor: `${game.accent}55`,
                                backgroundColor: `${game.accent}1a`,
                              }}
                            >
                              {game.category}
                            </span>
                            {game.source === 'community' && (
                              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/45 text-purple-200">
                                Community
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-200/90 mt-1">{game.description}</p>
                          <p className="text-[11px] text-slate-400 mt-1.5">
                            By {game.creatorName} · Controls: {game.controls}
                            {game.source === 'community' && typeof game.plays === 'number'
                              ? ` · ${game.plays} play${game.plays === 1 ? '' : 's'}`
                              : ''}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-black/25">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void launchGame(game)}
                          className="h-9 px-4 rounded-xl bg-[#309C48] hover:bg-emerald-500 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Play Now</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemixInMaker(game)}
                          className="h-9 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          <span>Remix</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {game.source === 'community' && (
                          <button
                            type="button"
                            onClick={() => void handleToggleLike(game)}
                            className={`h-8 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                              game.likedByMe
                                ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                                : 'bg-white/6 border-white/12 text-slate-300 hover:text-white'
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${game.likedByMe ? 'fill-current' : ''}`} />
                            <span>{game.likeCount ?? 0}</span>
                          </button>
                        )}
                        {onShareTextToChat && (
                          <button
                            type="button"
                            onClick={() => void handleShareGame(game)}
                            className="h-8 px-2.5 rounded-lg bg-white/6 hover:bg-emerald-500/20 border border-white/12 text-slate-200 hover:text-emerald-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Share</span>
                          </button>
                        )}
                        {game.source === 'community' && (game.creatorId === userId || isOwnerUser) && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteCommunityGame(game.id)}
                            className="h-8 w-8 rounded-lg bg-white/6 hover:bg-rose-500/25 border border-white/12 text-slate-400 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                            title="Delete game"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pb-6">
                {filteredGames.map((game) => (
                  <div
                    key={game.id}
                    className="rounded-2xl border border-white/12 bg-black/35 p-4 flex flex-col justify-between gap-3 hover:border-white/25 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl border border-white/15"
                          style={{ backgroundColor: `${game.accent}24` }}
                        >
                          {game.emoji}
                        </div>
                        <span
                          className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border"
                          style={{ color: game.accent, borderColor: `${game.accent}55` }}
                        >
                          {game.category}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-white truncate">{game.title}</h3>
                        <p className="text-[11px] text-slate-300 line-clamp-2 mt-0.5">
                          {game.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => void launchGame(game)}
                        className="flex-1 h-8 rounded-lg bg-[#309C48] hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Play</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemixInMaker(game)}
                        className="h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                        title="Remix in Game Maker"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GAME MAKER + AI BUILDER */}
      {tab === 'maker' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* AI Game Builder Bar */}
          <div className="px-4 sm:px-6 py-3 border-b border-white/10 bg-purple-950/25 space-y-2 shrink-0">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Sparkles className="w-4 h-4 text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAiBuild('create');
                    }
                  }}
                  placeholder="Ask AI Game Builder: e.g. 'Make a neon space dodge game with powerups'..."
                  maxLength={1000}
                  disabled={aiBuilding}
                  className="w-full h-10 pl-10 pr-4 rounded-xl bg-black/45 border border-purple-400/35 focus:border-purple-300 focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-400"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={aiBuilding || !aiPrompt.trim()}
                  onClick={() => void handleAiBuild('create')}
                  className="h-10 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {aiBuilding ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  <span>Build New</span>
                </button>
                <button
                  type="button"
                  disabled={aiBuilding || !aiPrompt.trim()}
                  onClick={() => void handleAiBuild('modify')}
                  className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/18 disabled:opacity-50 border border-white/15 text-purple-200 text-xs font-bold cursor-pointer"
                  title="Modify the current game code using AI"
                >
                  Modify Current
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="text-[10px] font-bold text-purple-300 shrink-0">Ideas:</span>
              {AI_GAME_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setAiPrompt(idea)}
                  className="text-[10px] px-2.5 py-1 rounded-full bg-white/6 hover:bg-purple-500/25 border border-white/10 text-slate-300 hover:text-white shrink-0 cursor-pointer"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          {/* Split Studio: Metadata + Editor | Live Sandboxed Preview */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0 overflow-y-auto lg:overflow-hidden">
            {/* Left Pane: Details & Code */}
            <div className="flex flex-col min-h-[380px] lg:min-h-0 border-b lg:border-b-0 lg:border-r border-white/10 p-4 gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={makerTitle}
                  onChange={(e) => setMakerTitle(e.target.value)}
                  maxLength={60}
                  placeholder="Game title"
                  className="sm:col-span-2 h-9 px-3 rounded-xl bg-black/45 border border-white/15 focus:border-[#9CFC33]/60 focus:outline-none text-xs font-bold text-white"
                />
                <select
                  value={makerCategory}
                  onChange={(e) => setMakerCategory(e.target.value as GameCategory)}
                  className="h-9 px-2.5 rounded-xl bg-black/55 border border-white/15 text-xs font-bold text-white focus:outline-none"
                >
                  {GAME_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={makerDesc}
                onChange={(e) => setMakerDesc(e.target.value)}
                maxLength={220}
                placeholder="Short description & controls..."
                className="h-9 px-3 rounded-xl bg-black/45 border border-white/15 focus:border-[#9CFC33]/60 focus:outline-none text-xs text-slate-200"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {MAKER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setMakerTitle(tpl.title);
                        setMakerCategory(tpl.category);
                        setMakerDesc(tpl.description);
                        setMakerCode(tpl.code);
                        setPreviewCode(tpl.code);
                        setPreviewKey((k) => k + 1);
                      }}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-slate-200 cursor-pointer"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-slate-400 tabular-nums">
                  {makerCode.length.toLocaleString()} / 65,000 chars
                </span>
              </div>

              <textarea
                value={makerCode}
                onChange={(e) => setMakerCode(e.target.value)}
                spellCheck={false}
                className="flex-1 min-h-[220px] w-full p-3 rounded-xl bg-[#050b08] border border-white/15 focus:border-[#9CFC33]/60 focus:outline-none font-mono text-[11px] leading-relaxed text-emerald-200 resize-none"
                placeholder="<!doctype html>..."
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewCode(makerCode);
                    setPreviewKey((k) => k + 1);
                  }}
                  className="h-9 px-4 rounded-xl bg-sky-500/85 hover:bg-sky-400 text-[#04111d] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Run Preview</span>
                </button>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handlePublish()}
                  className="h-9 px-5 rounded-xl bg-[#309C48] hover:bg-emerald-500 disabled:opacity-55 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {publishing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Upload to Community</span>
                </button>
              </div>
            </div>

            {/* Right Pane: Live Sandboxed Preview */}
            <div className="flex flex-col min-h-[380px] lg:min-h-0 p-4 gap-2 bg-black/25">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-300 flex items-center gap-1.5">
                  <Play className="w-3.5 h-3.5 text-[#9CFC33]" />
                  <span>Live Sandboxed Preview</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewKey((k) => k + 1)}
                  className="h-7 px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Restart</span>
                </button>
              </div>
              <iframe
                key={previewKey}
                title="Game Maker Preview"
                sandbox="allow-scripts"
                srcDoc={previewCode}
                className="flex-1 w-full min-h-[320px] rounded-2xl border border-emerald-400/25 bg-[#040a07]"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MY UPLOADS */}
      {tab === 'uploads' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 min-h-0">
          {myUploads.length === 0 ? (
            <div className="max-w-md mx-auto py-12 text-center space-y-3 rounded-2xl border border-dashed border-white/15 p-6">
              <p className="text-sm font-bold text-white">You haven’t uploaded any games yet.</p>
              <p className="text-xs text-slate-400">
                Use the <strong>Game Maker AI</strong> or remix any of the 20 built-in games to publish your first creation!
              </p>
              <button
                type="button"
                onClick={() => setTab('maker')}
                className="h-9 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Create a Game</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
              {myUploads.map((cg) => {
                const u = toUnifiedCommunity(cg);
                return (
                  <div
                    key={cg.id}
                    className="rounded-2xl border border-white/12 bg-black/35 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-2xl">{u.emoji}</span>
                        <span className="text-[10px] font-bold text-slate-300">
                          {cg.plays} plays · {cg.likeCount} likes
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-white truncate">{cg.title}</h3>
                      <p className="text-xs text-slate-300 line-clamp-2">{cg.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => void launchGame(u)}
                        className="flex-1 h-8 rounded-lg bg-[#309C48] hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Play</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemixInMaker(u)}
                        className="h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                        title="Edit / Remix"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                      </button>
                      {onShareTextToChat && (
                        <button
                          type="button"
                          onClick={() => void handleShareGame(u)}
                          className="h-8 px-2.5 rounded-lg bg-white/8 hover:bg-emerald-500/20 text-emerald-300 text-xs font-bold cursor-pointer"
                          title="Share to Chat"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteCommunityGame(cg.id)}
                        className="h-8 w-8 rounded-lg bg-white/8 hover:bg-rose-500/25 text-slate-400 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ACTIVE GAME PLAYER OVERLAY */}
      {activeGame && (
        <div
          data-testid="active-game-overlay"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2 sm:p-5"
        >
          <div
            className={`flex flex-col rounded-2xl border border-lime-400/35 bg-[#07130d] shadow-2xl overflow-hidden ${
              expandedPlayer ? 'w-full h-full' : 'w-[min(760px,96vw)] h-[min(640px,92vh)]'
            }`}
          >
            <div className="px-4 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-black/40 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xl">{activeGame.emoji}</span>
                <div className="min-w-0">
                  <p className="text-sm font-black text-white truncate">{activeGame.title}</p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {activeGame.controls} · by {activeGame.creatorName}
                  </p>
                </div>
              </div>
                <div className="flex items-center gap-1.5">
                  {!isOwnerUser && (
                    <span
                      className={`h-8 px-2.5 rounded-lg border text-xs font-bold tabular-nums inline-flex items-center gap-1 ${
                        remainingMs > 0
                          ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                          : 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{remainingMs > 0 ? formatPassTime(remainingMs) : 'Expired'}</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setPlayKey((k) => k + 1)}
                    className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/18 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Restart</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemixInMaker(activeGame)}
                    className="h-8 px-2.5 rounded-lg bg-purple-600/80 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Remix</span>
                  </button>
                  {onShareTextToChat && (
                    <button
                      type="button"
                      onClick={() => void handleShareGame(activeGame)}
                      className="h-8 px-2.5 rounded-lg bg-emerald-600/85 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Share</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpandedPlayer((v) => !v)}
                    className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/18 text-white flex items-center justify-center cursor-pointer"
                    title={expandedPlayer ? 'Shrink' : 'Expand'}
                  >
                    {expandedPlayer ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveGame(null)}
                    className="h-8 w-8 rounded-lg bg-white/10 hover:bg-rose-500/35 text-white flex items-center justify-center cursor-pointer"
                    title="Close game"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="relative flex-1 w-full bg-[#040a07] min-h-0">
                <iframe
                  key={`${activeGame.id}-${playKey}`}
                  title={activeGame.title}
                  sandbox="allow-scripts"
                  srcDoc={hasActivePass ? activeGame.code : ''}
                  className="w-full h-full border-0 bg-[#040a07]"
                />
                {!hasActivePass && (
                  <div className="absolute inset-0 bg-[#050d08]/95 backdrop-blur-sm flex items-center justify-center p-6">
                    <div className="max-w-sm w-full rounded-2xl border border-amber-400/35 bg-[#0c1a12] p-6 text-center space-y-4 shadow-2xl">
                      <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
                        <Clock className="w-6 h-6 text-amber-300" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-lg font-black text-white">Time&apos;s Up!</h3>
                        <p className="text-xs text-slate-300">
                          Your {GAME_PASS_DURATION_MINUTES}-minute Game Pass expired. Renew for{' '}
                          <strong className="text-amber-300">{GAME_PASS_COST_DOPES} Dopes</strong> to keep playing.
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Your balance: <strong className="text-white">{dopes} Dopes</strong>
                        {dopes < GAME_PASS_COST_DOPES
                          ? ' · Earn +10 Dopes every 10 chat messages!'
                          : ''}
                      </p>
                      {passError && (
                        <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-xl px-3 py-2">
                          {passError}
                        </p>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveGame(null)}
                          className="flex-1 h-10 rounded-xl bg-white/10 hover:bg-white/18 text-slate-200 text-xs font-bold cursor-pointer"
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          disabled={buyingPass || !onPurchaseGamePass || dopes < GAME_PASS_COST_DOPES}
                          onClick={() => void handleConfirmPurchasePass(false)}
                          className="flex-1 h-10 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-[#1b1302] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {buyingPass ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Coins className="w-3.5 h-3.5" />
                          )}
                          <span>Renew (+{GAME_PASS_DURATION_MINUTES}m)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
      )}

      {/* UNLOCK 30-MINUTE GAME PASS MODAL */}
      {unlockModalOpen && (
        <div
          data-testid="game-pass-modal"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="max-w-sm w-full rounded-2xl border border-amber-400/35 bg-[#09160f] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
                  <Coins className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">30-Minute Game Pass</h3>
                  <p className="text-[11px] text-slate-400">
                    {GAME_PASS_COST_DOPES} Dopes for {GAME_PASS_DURATION_MINUTES} minutes of play
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUnlockModalOpen(false);
                  setPendingGame(null);
                  setPassError(null);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pendingGame && (
              <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 flex items-center gap-2.5">
                <span className="text-2xl">{pendingGame.emoji}</span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{pendingGame.title}</p>
                  <p className="text-[10px] text-slate-400">Launches automatically after unlocking</p>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-black/40 border border-white/10 p-3 flex items-center justify-between text-xs">
              <span className="text-slate-300">Your Dopes balance</span>
              <span className={`font-black ${dopes >= GAME_PASS_COST_DOPES ? 'text-emerald-300' : 'text-rose-300'}`}>
                {dopes} Dopes
              </span>
            </div>

            {dopes < GAME_PASS_COST_DOPES && (
              <p className="text-[11px] text-amber-200/90 bg-amber-500/12 border border-amber-400/25 rounded-xl px-3 py-2">
                You need {GAME_PASS_COST_DOPES - dopes} more Dopes. Send messages in chat to earn{' '}
                <strong>+10 Dopes every 10 messages</strong>! Building &amp; uploading in Game Maker AI stays free.
              </p>
            )}

            {passError && (
              <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-xl px-3 py-2">
                {passError}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setUnlockModalOpen(false);
                  setPendingGame(null);
                  setPassError(null);
                }}
                className="flex-1 h-10 rounded-xl bg-white/10 hover:bg-white/18 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={buyingPass || !onPurchaseGamePass || dopes < GAME_PASS_COST_DOPES}
                onClick={() => void handleConfirmPurchasePass(true)}
                className="flex-1 h-10 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-[#1b1302] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {buyingPass ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Coins className="w-3.5 h-3.5" />
                )}
                <span>Unlock ({GAME_PASS_COST_DOPES} Dopes)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

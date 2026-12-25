import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Copy,
  Gift,
  Heart,
  Loader2,
  Send,
  Shuffle,
  Snowflake,
  Sparkles,
  Trash2,
  Users,
  Eye,
  EyeOff,
} from 'lucide-react';
import { readDeviceSessionToken } from '@/lib/deviceSession';
import { supabase } from '@/lib/supabase';
import holidayIntroBackdrop from '@/assets/images/holiday_intro_backdrop_1798103007666.jpg';

type HolidayWishCategory = 'christmas' | 'newyear' | 'shoutout';

interface HolidayWish {
  id: string;
  userId: string;
  authorName: string;
  category: HolidayWishCategory;
  text: string;
  likeCount: number;
  likedByMe: boolean;
  createdAt: string;
}

interface DailyGiftState {
  claimedToday: boolean;
  lastClaimDate: string | null;
  rewardAmount: number;
  todayKey: string;
}

interface SantaPair {
  giver: string;
  receiver: string;
}

interface HolidayHubViewProps {
  userId: string;
  isOwnerUser: boolean;
  dopes: number;
  snowEnabled: boolean;
  activeRoomName: string | null;
  onToggleSnow: () => void;
  onTriggerFireworks: () => void;
  onDopesUpdated: (nextDopes: number) => void;
  onShareTextToChat?: (text: string) => Promise<void>;
  onBackToChat: () => void;
  embedded?: boolean;
}

const CATEGORY_LABELS: Record<HolidayWishCategory, string> = {
  christmas: 'Christmas Wish',
  newyear: 'New Year Goal',
  shoutout: 'Shoutout',
};

function getCountdown() {
  const now = new Date();
  const targetYear = now.getFullYear() + 1;
  const target = new Date(targetYear, 0, 1, 0, 0, 0).getTime();
  const diff = Math.max(0, target - now.getTime());
  return {
    targetYear,
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    minutes: Math.floor((diff % 3_600_000) / 60_000),
    seconds: Math.floor((diff % 60_000) / 1_000),
  };
}

function buildDerangement(names: string[]): SantaPair[] | null {
  const clean = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
  if (clean.length < 2) return null;
  const receivers = [...clean];
  for (let attempt = 0; attempt < 40; attempt += 1) {
    for (let i = receivers.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [receivers[i], receivers[j]] = [receivers[j], receivers[i]];
    }
    if (clean.every((giver, idx) => giver !== receivers[idx])) {
      return clean.map((giver, idx) => ({ giver, receiver: receivers[idx] }));
    }
  }
  // Deterministic cyclic shift fallback guarantees zero self-matches
  return clean.map((giver, idx) => ({
    giver,
    receiver: clean[(idx + 1) % clean.length],
  }));
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  let token = readDeviceSessionToken(typeof window !== 'undefined' ? window.localStorage : null);
  if (!token) {
    const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
    token = data.session?.access_token ?? null;
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function HolidayHubView({
  userId,
  isOwnerUser,
  dopes,
  snowEnabled,
  activeRoomName,
  onToggleSnow,
  onTriggerFireworks,
  onDopesUpdated,
  onShareTextToChat,
  onBackToChat,
  embedded = false,
}: HolidayHubViewProps) {
  const [countdown, setCountdown] = useState(() => getCountdown());
  const [wishes, setWishes] = useState<HolidayWish[]>([]);
  const [dailyGift, setDailyGift] = useState<DailyGiftState>({
    claimedToday: false,
    lastClaimDate: null,
    rewardAmount: 15,
    todayKey: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [wishText, setWishText] = useState('');
  const [wishCategory, setWishCategory] = useState<HolidayWishCategory>('christmas');
  const [filterCat, setFilterCat] = useState<'all' | HolidayWishCategory>('all');
  const [postingWish, setPostingWish] = useState(false);
  const [claimingGift, setClaimingGift] = useState(false);
  const [sharingKey, setSharingKey] = useState<string | null>(null);

  // Secret Santa Matcher state (local session helper)
  const [santaInput, setSantaInput] = useState('');
  const [santaNames, setSantaNames] = useState<string[]>([]);
  const [santaPairs, setSantaPairs] = useState<SantaPair[]>([]);
  const [revealedGivers, setRevealedGivers] = useState<Record<string, boolean>>({});
  const [copiedPairs, setCopiedPairs] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/holiday/state', { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Could not load Holiday Hub right now.');
      } else {
        setWishes(Array.isArray(data.wishes) ? data.wishes : []);
        if (data.dailyGift) {
          setDailyGift(data.dailyGift);
        }
      }
    } catch {
      setError('Could not reach the Holiday Hub service.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const handleClaimGift = async () => {
    if (claimingGift || dailyGift.claimedToday) return;
    setClaimingGift(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/holiday/gift/claim', { method: 'POST', headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Could not claim today’s gift.');
        if (data?.claimedToday) {
          setDailyGift((prev) => ({ ...prev, claimedToday: true }));
        }
      } else {
        setDailyGift((prev) => ({ ...prev, claimedToday: true }));
        if (typeof data.dopes === 'number') {
          onDopesUpdated(data.dopes);
        }
        onTriggerFireworks();
        showTempNotice(`Unwrapped +${data.amount ?? 15} Dopes! Happy Holidays.`);
      }
    } catch {
      setError('Network error claiming Holiday Gift.');
    } finally {
      setClaimingGift(false);
    }
  };

  const handlePostWish = async (e: FormEvent) => {
    e.preventDefault();
    if (postingWish || wishText.trim().length < 3) return;
    setPostingWish(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/holiday/wishes', {
        method: 'POST',
        headers,
        body: JSON.stringify({ category: wishCategory, text: wishText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Could not post your wish.');
      } else if (data.wish) {
        setWishes((prev) => [data.wish as HolidayWish, ...prev]);
        setWishText('');
        showTempNotice('Posted to the Wish Wall.');
      }
    } catch {
      setError('Network error posting wish.');
    } finally {
      setPostingWish(false);
    }
  };

  const handleLikeWish = async (wishId: string) => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/holiday/wishes/${encodeURIComponent(wishId)}/like`, {
        method: 'POST',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.likeCount === 'number') {
        setWishes((prev) =>
          prev.map((w) =>
            w.id === wishId
              ? { ...w, likeCount: data.likeCount, likedByMe: Boolean(data.likedByMe) }
              : w,
          ),
        );
      }
    } catch {
      // Ignore silent cheer failure
    }
  };

  const handleDeleteWish = async (wishId: string) => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/holiday/wishes/${encodeURIComponent(wishId)}`, {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        setWishes((prev) => prev.filter((w) => w.id !== wishId));
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || 'Could not remove that entry.');
      }
    } catch {
      setError('Network error removing wish.');
    }
  };

  const handleShare = async (key: string, text: string) => {
    if (!onShareTextToChat) return;
    setSharingKey(key);
    try {
      await onShareTextToChat(text);
      showTempNotice(activeRoomName ? `Shared to ${activeRoomName}.` : 'Shared to chat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not share to chat.');
    } finally {
      setSharingKey(null);
    }
  };

  const handleAddSantaName = (e: FormEvent) => {
    e.preventDefault();
    const parts = santaInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setSantaNames((prev) => {
      const set = new Set(prev);
      for (const p of parts) {
        if (set.size < 32) set.add(p.slice(0, 32));
      }
      return Array.from(set);
    });
    setSantaInput('');
    setSantaPairs([]);
    setRevealedGivers({});
  };

  const handleShuffleSanta = () => {
    const pairs = buildDerangement(santaNames);
    if (!pairs) {
      setError('Add at least 2 participants to draw Secret Santa pairs.');
      return;
    }
    setError(null);
    setSantaPairs(pairs);
    setRevealedGivers({});
  };

  const handleCopySanta = async () => {
    if (santaPairs.length === 0) return;
    const text = [
      `Secret Santa Draw (${countdown.targetYear})`,
      ...santaPairs.map((p) => `${p.giver} -> ${p.receiver}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPairs(true);
      window.setTimeout(() => setCopiedPairs(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const visibleWishes =
    filterCat === 'all' ? wishes : wishes.filter((w) => w.category === filterCat);

  return (
    <div
      data-testid="holiday-hub-view"
      className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#06140e]/85 backdrop-blur-md ${embedded ? '' : 'rounded-none md:rounded-2xl border border-[#f6d365]/25'}`}
    >
      {/* Header */}
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#05120c]/75">
        <div className="flex items-center gap-3 min-w-0">
          {!embedded && (
            <button
              type="button"
              onClick={onBackToChat}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#a7f3d0] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              aria-label="Back to chat"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-[#fef3c7] truncate">
              Doomsday Christmas New Year Hub
            </h1>
            <p className="text-[11px] text-[#a7f3d0]/80 truncate">
              Countdown <span className="text-[#f6d365]">·</span> Daily Gift{' '}
              <span className="text-[#f6d365]">·</span> Wish Wall{' '}
              <span className="text-[#f6d365]">·</span> Secret Santa
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-[#f6d365] tabular-nums pr-2">
            <Coins className="w-3.5 h-3.5" />
            <span>{isOwnerUser ? '∞' : dopes} Dopes</span>
          </div>
          <button
            type="button"
            onClick={onToggleSnow}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              snowEnabled
                ? 'bg-[#0e4430] border-[#f6d365]/40 text-[#fef3c7]'
                : 'bg-white/5 border-white/10 text-[#a7f3d0] hover:text-white'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Snowflake className="w-3.5 h-3.5" />
              <span>{snowEnabled ? 'Snow On' : 'Snow Off'}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onTriggerFireworks}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#b88628] to-[#e11d48] hover:brightness-110 text-white whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Fireworks</span>
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {error && (
          <div className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs">
            {error}
          </div>
        )}
        {notice && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-100 text-xs">
            {notice}
          </div>
        )}

        {/* Hero Countdown + Daily Gift */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 relative rounded-2xl overflow-hidden border border-[#f6d365]/30 min-h-[190px] flex flex-col justify-between p-5 sm:p-6">
            {!heroImgFailed && (
              <img
                src={holidayIntroBackdrop}
                alt="Winter courtyard fireworks"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
            )}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(125deg, rgba(4, 18, 12, 0.92) 0%, rgba(5, 22, 16, 0.72) 55%, rgba(28, 8, 16, 0.68) 100%)',
              }}
            />

            <div className="relative z-10 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[#f6d365]">
                Midnight Countdown · {countdown.targetYear}
              </p>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                Merry Christmas &amp; Happy New Year
              </h2>
            </div>

            <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 pt-5">
              <div className="flex items-center gap-5 sm:gap-7 tabular-nums">
                {[
                  { label: 'Days', value: String(countdown.days).padStart(2, '0') },
                  { label: 'Hours', value: String(countdown.hours).padStart(2, '0') },
                  { label: 'Minutes', value: String(countdown.minutes).padStart(2, '0') },
                  { label: 'Seconds', value: String(countdown.seconds).padStart(2, '0') },
                ].map((unit) => (
                  <div key={unit.label} className="flex flex-col">
                    <span className="text-2xl sm:text-3xl font-black text-[#f6d365] leading-none">
                      {unit.value}
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.18em] text-[#d1fae5]/80 mt-1">
                      {unit.label}
                    </span>
                  </div>
                ))}
              </div>

              {onShareTextToChat && (
                <button
                  type="button"
                  disabled={sharingKey === 'countdown'}
                  onClick={() =>
                    void handleShare(
                      'countdown',
                      `New Year ${countdown.targetYear} Countdown: ${countdown.days}d ${countdown.hours}h ${countdown.minutes}m left! Merry Christmas & Happy New Year everyone.`,
                    )
                  }
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5 text-[#f6d365]" />
                  <span>Share Countdown</span>
                </button>
              )}
            </div>
          </div>

          {/* Daily Gift Card */}
          <div className="rounded-2xl border border-[#f6d365]/30 bg-gradient-to-br from-[#0c2d20]/90 via-[#081f16]/90 to-[#241016]/85 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-[#f6d365]">
                <Gift className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-[0.2em]">
                  Daily Holiday Gift
                </span>
              </div>
              <h3 className="text-lg font-bold text-white">
                +{dailyGift.rewardAmount} Dopes every day
              </h3>
              <p className="text-xs text-[#a7f3d0]/80 leading-relaxed">
                Open one festive gift each UTC day to add bonus Dopes directly to your account balance.
              </p>
            </div>

            <button
              type="button"
              data-testid="claim-holiday-gift-btn"
              disabled={claimingGift || dailyGift.claimedToday}
              onClick={handleClaimGift}
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                dailyGift.claimedToday
                  ? 'bg-white/10 text-[#a7f3d0] border border-white/10 cursor-default'
                  : 'bg-gradient-to-r from-[#b88628] via-[#d99f32] to-[#e11d48] text-white hover:brightness-110 shadow-lg'
              }`}
            >
              {claimingGift ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : dailyGift.claimedToday ? (
                <>
                  <Check className="w-4 h-4 text-[#6ee7b7]" />
                  <span>Claimed Today</span>
                </>
              ) : (
                <>
                  <Gift className="w-4 h-4" />
                  <span>Unwrap +{dailyGift.rewardAmount} Dopes</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Main 2-column grid: Wish Wall + Secret Santa */}
        <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Wish Wall & New Year Resolutions */}
          <div className="xl:col-span-2 rounded-2xl border border-white/10 bg-[#05140e]/75 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#fef3c7]">
                  Wish Wall &amp; New Year Resolutions
                </h3>
                <p className="text-xs text-[#a7f3d0]/75">
                  Post a Christmas wish, New Year goal, or shoutout for the community.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                {(['all', 'christmas', 'newyear', 'shoutout'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                      filterCat === cat
                        ? 'bg-[#f6d365]/20 text-[#fef3c7] border border-[#f6d365]/40'
                        : 'text-[#a7f3d0]/75 hover:text-white border border-transparent'
                    }`}
                  >
                    {cat === 'all' ? 'All' : cat === 'christmas' ? 'Wishes' : cat === 'newyear' ? 'Goals' : 'Shoutouts'}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handlePostWish} className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {(['christmas', 'newyear', 'shoutout'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setWishCategory(cat)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      wishCategory === cat
                        ? 'bg-[#0e4430] border-[#f6d365]/50 text-[#fef3c7]'
                        : 'bg-white/5 border-white/10 text-[#a7f3d0]/75 hover:text-white'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={wishText}
                  onChange={(e) => setWishText(e.target.value)}
                  maxLength={280}
                  placeholder={`Write your ${CATEGORY_LABELS[wishCategory].toLowerCase()}...`}
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#04100b] border border-white/15 text-sm text-white placeholder-[#6b8e78] focus:outline-none focus:ring-2 focus:ring-[#f6d365]/40"
                />
                <button
                  type="submit"
                  disabled={postingWish || wishText.trim().length < 3}
                  className="px-4 py-2.5 rounded-xl bg-[#157347] hover:bg-[#198754] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5"
                >
                  {postingWish ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Post</span>
                </button>
              </div>
            </form>

            {loading ? (
              <div className="py-10 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-[#f6d365]" />
              </div>
            ) : visibleWishes.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#8fb889]">
                No entries yet in this category. Be the first to share a wish or goal.
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleWishes.map((w) => {
                  const canDelete = isOwnerUser || w.userId === userId;
                  return (
                    <article
                      key={w.id}
                      className="rounded-xl border border-white/10 bg-[#071c13]/75 px-4 py-3 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#a7f3d0]/80">
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-[#fef3c7]">{w.authorName}</span>
                          <span className="mx-1.5 text-[#f6d365]">·</span>
                          <span>{CATEGORY_LABELS[w.category]}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleLikeWish(w.id)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer tabular-nums ${
                              w.likedByMe
                                ? 'text-rose-300 bg-rose-500/15'
                                : 'text-[#a7f3d0]/80 hover:text-rose-300 hover:bg-white/5'
                            }`}
                            aria-label="Cheer wish"
                          >
                            <Heart className={`w-3.5 h-3.5 ${w.likedByMe ? 'fill-rose-400 text-rose-400' : ''}`} />
                            <span>{w.likeCount}</span>
                          </button>
                          {onShareTextToChat && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleShare(
                                  w.id,
                                  `[${CATEGORY_LABELS[w.category]}] ${w.authorName}: ${w.text}`,
                                )
                              }
                              className="p-1.5 rounded-lg text-[#a7f3d0]/75 hover:text-[#f6d365] hover:bg-white/5 cursor-pointer"
                              aria-label="Share to chat"
                              title="Share to chat"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteWish(w.id)}
                              className="p-1.5 rounded-lg text-[#a7f3d0]/60 hover:text-rose-300 hover:bg-white/5 cursor-pointer"
                              aria-label="Delete wish"
                              title="Delete wish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-[#eef5ec] leading-relaxed whitespace-pre-wrap break-words">
                        {w.text}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Secret Santa Matcher */}
          <div className="rounded-2xl border border-white/10 bg-[#05140e]/75 p-5 space-y-4 h-fit">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#f6d365]">
                <Users className="w-4 h-4" />
                <h3 className="text-base font-bold text-[#fef3c7]">Secret Santa Matcher</h3>
              </div>
              <p className="text-xs text-[#a7f3d0]/75">
                Add friend names (comma-separated allowed) and draw private non-self gift pairings.
              </p>
            </div>

            <form onSubmit={handleAddSantaName} className="flex gap-2">
              <input
                type="text"
                value={santaInput}
                onChange={(e) => setSantaInput(e.target.value)}
                placeholder="Alex, Sam, Priya..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#04100b] border border-white/15 text-sm text-white placeholder-[#6b8e78] focus:outline-none focus:ring-2 focus:ring-[#f6d365]/40"
              />
              <button
                type="submit"
                disabled={!santaInput.trim()}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-45 text-xs font-semibold text-white cursor-pointer"
              >
                Add
              </button>
            </form>

            {santaNames.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {santaNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setSantaNames((prev) => prev.filter((n) => n !== name));
                      setSantaPairs([]);
                    }}
                    className="text-xs text-[#eef5ec] bg-white/10 hover:bg-rose-500/20 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                    title="Click to remove"
                  >
                    {name} ×
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShuffleSanta}
                disabled={santaNames.length < 2}
                className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#0e4e34] to-[#b88628] disabled:opacity-45 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Draw Pairs</span>
              </button>
              {santaPairs.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleCopySanta()}
                  className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedPairs ? <Check className="w-3.5 h-3.5 text-[#6ee7b7]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedPairs ? 'Copied' : 'Copy'}</span>
                </button>
              )}
            </div>

            {santaPairs.length > 0 && (
              <div className="divide-y divide-white/10 border-t border-white/10 pt-2">
                {santaPairs.map((pair) => {
                  const revealed = Boolean(revealedGivers[pair.giver]);
                  return (
                    <div
                      key={pair.giver}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-semibold text-[#eef5ec]">{pair.giver}</span>
                        <span className="mx-1.5 text-[#f6d365]">→</span>
                        <span className={revealed ? 'font-bold text-[#f6d365]' : 'text-[#6b8e78]'}>
                          {revealed ? pair.receiver : 'Hidden'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedGivers((prev) => ({
                            ...prev,
                            [pair.giver]: !prev[pair.giver],
                          }))
                        }
                        className="text-[#a7f3d0] hover:text-white p-1 rounded-md cursor-pointer"
                        aria-label={revealed ? 'Hide pairing' : 'Reveal pairing'}
                      >
                        {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

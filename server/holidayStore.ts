import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type HolidayWishCategory = 'christmas' | 'newyear' | 'shoutout';

export interface HolidayWishRecord {
  id: string;
  userId: string;
  authorName: string;
  category: HolidayWishCategory;
  text: string;
  likes: string[];
  createdAt: string;
}

interface HolidayDbShape {
  wishes: HolidayWishRecord[];
  dailyClaims: Record<string, string>; // userId -> YYYY-MM-DD
}

const VALID_CATEGORIES = new Set<HolidayWishCategory>(['christmas', 'newyear', 'shoutout']);
const MAX_WISHES = 250;

export const HOLIDAY_DAILY_GIFT_DOPES = 15;

function todayDateKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createHolidayStore(dataDir: string) {
  const filePath = path.join(dataDir, 'holiday-store.json');

  const load = (): HolidayDbShape => {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<HolidayDbShape>;
        return {
          wishes: Array.isArray(parsed.wishes) ? parsed.wishes : [],
          dailyClaims:
            parsed.dailyClaims && typeof parsed.dailyClaims === 'object' ? parsed.dailyClaims : {},
        };
      }
    } catch {
      // Fallback to clean store
    }
    return { wishes: [], dailyClaims: {} };
  };

  let db: HolidayDbShape = load();

  const save = () => {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist holiday store:', err);
    }
  };

  const listWishes = (viewerId?: string | null) =>
    db.wishes.map((w) => ({
      id: w.id,
      userId: w.userId,
      authorName: w.authorName,
      category: w.category,
      text: w.text,
      likeCount: Array.isArray(w.likes) ? w.likes.length : 0,
      likedByMe: Boolean(viewerId && Array.isArray(w.likes) && w.likes.includes(viewerId)),
      createdAt: w.createdAt,
    }));

  const createWish = (input: {
    userId: string;
    authorName: string;
    category: string;
    text: string;
  }) => {
    const cleanText = input.text.trim().slice(0, 280);
    if (cleanText.length < 3) {
      return { ok: false as const, error: 'Write at least 3 characters for your wish or goal.' };
    }
    const catRaw = input.category.trim().toLowerCase() as HolidayWishCategory;
    const category: HolidayWishCategory = VALID_CATEGORIES.has(catRaw) ? catRaw : 'christmas';
    const record: HolidayWishRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      authorName: input.authorName.trim().slice(0, 48) || 'Member',
      category,
      text: cleanText,
      likes: [],
      createdAt: new Date().toISOString(),
    };
    db.wishes = [record, ...db.wishes].slice(0, MAX_WISHES);
    save();
    return {
      ok: true as const,
      wish: {
        id: record.id,
        userId: record.userId,
        authorName: record.authorName,
        category: record.category,
        text: record.text,
        likeCount: 0,
        likedByMe: false,
        createdAt: record.createdAt,
      },
    };
  };

  const toggleLike = (wishId: string, userId: string) => {
    const wish = db.wishes.find((w) => w.id === wishId);
    if (!wish) return { ok: false as const, error: 'Wish not found.' };
    if (!Array.isArray(wish.likes)) wish.likes = [];
    const idx = wish.likes.indexOf(userId);
    let likedByMe = false;
    if (idx >= 0) {
      wish.likes.splice(idx, 1);
      likedByMe = false;
    } else {
      wish.likes.push(userId);
      likedByMe = true;
    }
    save();
    return { ok: true as const, likeCount: wish.likes.length, likedByMe };
  };

  const deleteWish = (wishId: string, userId: string, isOwner: boolean) => {
    const idx = db.wishes.findIndex((w) => w.id === wishId);
    if (idx < 0) return { ok: false as const, error: 'Wish not found.' };
    const wish = db.wishes[idx];
    if (wish.userId !== userId && !isOwner) {
      return { ok: false as const, error: 'You can only delete your own wishes.' };
    }
    db.wishes.splice(idx, 1);
    save();
    return { ok: true as const };
  };

  const getDailyGiftStatus = (userId: string) => {
    const today = todayDateKey();
    const lastClaimDate = db.dailyClaims[userId] ?? null;
    return {
      claimedToday: lastClaimDate === today,
      lastClaimDate,
      rewardAmount: HOLIDAY_DAILY_GIFT_DOPES,
      todayKey: today,
    };
  };

  const claimDailyGift = (userId: string) => {
    const today = todayDateKey();
    if (db.dailyClaims[userId] === today) {
      return {
        ok: false as const,
        error: 'You already claimed today’s Holiday Gift! Come back tomorrow.',
        claimedToday: true,
      };
    }
    db.dailyClaims[userId] = today;
    save();
    return {
      ok: true as const,
      amount: HOLIDAY_DAILY_GIFT_DOPES,
      claimedToday: true,
      todayKey: today,
    };
  };

  return {
    listWishes,
    createWish,
    toggleLike,
    deleteWish,
    getDailyGiftStatus,
    claimDailyGift,
  };
}

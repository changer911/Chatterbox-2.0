import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type GameCategory = 'Action' | 'Arcade' | 'Puzzle' | 'Reflex' | 'Classic' | 'Chill';

export const ALLOWED_GAME_CATEGORIES = new Set<GameCategory>([
  'Action',
  'Arcade',
  'Puzzle',
  'Reflex',
  'Classic',
  'Chill',
]);

export const MAX_GAME_CODE_LENGTH = 65_000;
export const MAX_COMMUNITY_GAMES = 200;

export interface StoredCommunityGame {
  id: string;
  title: string;
  description: string;
  category: GameCategory;
  accent: string;
  creatorId: string;
  creatorName: string;
  code: string;
  plays: number;
  likedBy: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicCommunityGame {
  id: string;
  title: string;
  description: string;
  category: GameCategory;
  accent: string;
  creatorId: string;
  creatorName: string;
  code: string;
  plays: number;
  likeCount: number;
  likedByMe: boolean;
  createdAt: string;
  updatedAt: string;
}

const ACCENT_BY_CATEGORY: Record<GameCategory, string> = {
  Action: '#fb7185',
  Arcade: '#9CFC33',
  Puzzle: '#38bdf8',
  Reflex: '#facc15',
  Classic: '#34d399',
  Chill: '#c084fc',
};

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

export function createGamesStore(dataDir: string) {
  const filePath = path.join(dataDir, 'community-games.json');
  let games: StoredCommunityGame[] = [];

  const ensureLoaded = () => {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          games = parsed.filter(
            (g): g is StoredCommunityGame =>
              Boolean(g) &&
              typeof g === 'object' &&
              typeof g.id === 'string' &&
              typeof g.title === 'string' &&
              typeof g.code === 'string' &&
              typeof g.creatorId === 'string',
          );
        }
      }
    } catch {
      games = [];
    }
  };

  const persist = () => {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      const tmp = `${filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(games, null, 2), 'utf8');
      fs.renameSync(tmp, filePath);
    } catch (err) {
      console.error('Failed to persist community games:', err);
    }
  };

  ensureLoaded();

  const toPublic = (g: StoredCommunityGame, viewerId: string | null): PublicCommunityGame => ({
    id: g.id,
    title: g.title,
    description: g.description,
    category: g.category,
    accent: g.accent,
    creatorId: g.creatorId,
    creatorName: g.creatorName,
    code: g.code,
    plays: Number.isFinite(g.plays) ? g.plays : 0,
    likeCount: Array.isArray(g.likedBy) ? g.likedBy.length : 0,
    likedByMe: Boolean(viewerId && Array.isArray(g.likedBy) && g.likedBy.includes(viewerId)),
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  });

  return {
    list(viewerId: string | null): PublicCommunityGame[] {
      return [...games]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((g) => toPublic(g, viewerId));
    },

    create(input: {
      title: unknown;
      description: unknown;
      category: unknown;
      accent?: unknown;
      code: unknown;
      creatorId: string;
      creatorName: string;
    }): { ok: true; game: PublicCommunityGame } | { ok: false; error: string } {
      const title = typeof input.title === 'string' ? input.title.trim().slice(0, 60) : '';
      const description =
        typeof input.description === 'string' ? input.description.trim().slice(0, 220) : '';
      const catRaw = typeof input.category === 'string' ? input.category.trim() : 'Arcade';
      const category: GameCategory = ALLOWED_GAME_CATEGORIES.has(catRaw as GameCategory)
        ? (catRaw as GameCategory)
        : 'Arcade';
      const code = typeof input.code === 'string' ? input.code.trim() : '';

      if (title.length < 2) {
        return { ok: false, error: 'Give your game a title (at least 2 characters).' };
      }
      if (code.length < 20) {
        return { ok: false, error: 'Game code is too short. Write or generate a playable game first.' };
      }
      if (code.length > MAX_GAME_CODE_LENGTH) {
        return { ok: false, error: 'Game code must be under 65 KB.' };
      }
      if (games.length >= MAX_COMMUNITY_GAMES) {
        return { ok: false, error: 'Community arcade storage is full. Delete an older upload first.' };
      }

      const now = new Date().toISOString();
      const stored: StoredCommunityGame = {
        id: `cg-${crypto.randomUUID().slice(0, 12)}`,
        title,
        description: description || 'Player-made HTML5 game.',
        category,
        accent: sanitizeHexColor(input.accent, ACCENT_BY_CATEGORY[category]),
        creatorId: input.creatorId,
        creatorName: input.creatorName.slice(0, 40) || 'Player',
        code,
        plays: 0,
        likedBy: [],
        createdAt: now,
        updatedAt: now,
      };
      games.unshift(stored);
      persist();
      return { ok: true, game: toPublic(stored, input.creatorId) };
    },

    incrementPlay(id: string): { ok: true; plays: number } | { ok: false; error: string } {
      const target = games.find((g) => g.id === id);
      if (!target) return { ok: false, error: 'Game not found.' };
      target.plays = (target.plays || 0) + 1;
      persist();
      return { ok: true, plays: target.plays };
    },

    toggleLike(
      id: string,
      userId: string,
    ): { ok: true; likeCount: number; likedByMe: boolean } | { ok: false; error: string } {
      const target = games.find((g) => g.id === id);
      if (!target) return { ok: false, error: 'Game not found.' };
      if (!Array.isArray(target.likedBy)) target.likedBy = [];
      const idx = target.likedBy.indexOf(userId);
      let likedByMe = false;
      if (idx >= 0) {
        target.likedBy.splice(idx, 1);
      } else {
        target.likedBy.push(userId);
        likedByMe = true;
      }
      persist();
      return { ok: true, likeCount: target.likedBy.length, likedByMe };
    },

    remove(
      id: string,
      requesterId: string,
      isOwner: boolean,
    ): { ok: true } | { ok: false; status: number; error: string } {
      const idx = games.findIndex((g) => g.id === id);
      if (idx < 0) return { ok: false, status: 404, error: 'Game not found.' };
      const target = games[idx];
      if (target.creatorId !== requesterId && !isOwner) {
        return { ok: false, status: 403, error: 'You can only delete games you uploaded.' };
      }
      games.splice(idx, 1);
      persist();
      return { ok: true };
    },
  };
}

import type { AvatarConfig3D, Profile } from './types.ts';
import { isOwnerProfile } from './roles.ts';

export type AvatarCategory = 'skin' | 'face' | 'hair' | 'shirt' | 'pants' | 'accessory';
export type AvatarRarity = 'starter' | 'common' | 'rare' | 'epic' | 'mythic';

export interface AvatarItem3D {
  id: string;
  name: string;
  category: AvatarCategory;
  rarity: AvatarRarity;
  price: number;
  swatch: string;
  accent?: string;
  description: string;
}

export const AVATAR_CATEGORIES: { id: AvatarCategory; label: string }[] = [
  { id: 'skin', label: 'Skin' },
  { id: 'face', label: 'Face' },
  { id: 'hair', label: 'Hair' },
  { id: 'shirt', label: 'Shirt' },
  { id: 'pants', label: 'Pants' },
  { id: 'accessory', label: 'Accessory' },
];

export const RARITY_STYLES: Record<
  AvatarRarity,
  { label: string; badgeClass: string; borderClass: string }
> = {
  starter: {
    label: 'STARTER',
    badgeClass: 'bg-slate-600/40 text-slate-200',
    borderClass: 'border-slate-500/40',
  },
  common: {
    label: 'COMMON',
    badgeClass: 'bg-emerald-500/20 text-emerald-300',
    borderClass: 'border-emerald-400/45',
  },
  rare: {
    label: 'RARE',
    badgeClass: 'bg-sky-500/20 text-sky-300',
    borderClass: 'border-sky-400/50',
  },
  epic: {
    label: 'EPIC',
    badgeClass: 'bg-purple-500/25 text-purple-300',
    borderClass: 'border-purple-400/55',
  },
  mythic: {
    label: 'MYTHIC',
    badgeClass: 'bg-amber-500/25 text-amber-300',
    borderClass: 'border-amber-400/60',
  },
};

export const AVATAR_ITEMS: AvatarItem3D[] = [
  // Skin tones
  { id: 'skin-classic', name: 'Classic Fair', category: 'skin', rarity: 'starter', price: 0, swatch: '#f6d1b0', description: 'Warm classic fair skin tone.' },
  { id: 'skin-peach', name: 'Warm Peach', category: 'skin', rarity: 'starter', price: 0, swatch: '#eab994', description: 'Soft sunlit peach tone.' },
  { id: 'skin-tan', name: 'Golden Tan', category: 'skin', rarity: 'starter', price: 0, swatch: '#d39a6d', description: 'Sun-kissed golden tan.' },
  { id: 'skin-brown', name: 'Rich Bronze', category: 'skin', rarity: 'starter', price: 0, swatch: '#9c6844', description: 'Rich warm bronze complexion.' },
  { id: 'skin-espresso', name: 'Deep Espresso', category: 'skin', rarity: 'starter', price: 0, swatch: '#5e3b28', description: 'Deep espresso tone.' },
  { id: 'skin-cyber', name: 'Cyber Mint', category: 'skin', rarity: 'rare', price: 45, swatch: '#6ee7b7', accent: '#10b981', description: 'Bio-glowing synthetic mint finish.' },
  { id: 'skin-obsidian', name: 'Void Obsidian', category: 'skin', rarity: 'epic', price: 90, swatch: '#2a2838', accent: '#a855f7', description: 'Sleek dark matte obsidian avatar shell.' },

  // Faces
  { id: 'face-smile', name: 'Classic Smile', category: 'face', rarity: 'starter', price: 0, swatch: '#fde68a', description: 'Iconic cheerful blocky grin.' },
  { id: 'face-cool-wink', name: 'Friendly Wink', category: 'face', rarity: 'starter', price: 0, swatch: '#a7f3d0', description: 'Playful smirk and wink.' },
  { id: 'face-determined', name: 'Focused Hero', category: 'face', rarity: 'common', price: 30, swatch: '#93c5fd', description: 'Sharp brows and confident smile.' },
  { id: 'face-star-eyes', name: 'Starry Hype', category: 'face', rarity: 'common', price: 40, swatch: '#f9a8d4', description: 'Glowing golden star eyes and open grin.' },
  { id: 'face-gamer-visor', name: 'Pixel Shades', category: 'face', rarity: 'rare', price: 55, swatch: '#38bdf8', accent: '#0ea5e9', description: 'Crisp retro pixel sunglasses.' },
  { id: 'face-laser-eyes', name: 'Doom Gaze', category: 'face', rarity: 'mythic', price: 120, swatch: '#9cfc33', accent: '#166534', description: 'Radiant emerald energy eyes.' },

  // Hair
  { id: 'hair-none', name: 'Clean Cut', category: 'hair', rarity: 'starter', price: 0, swatch: '#64748b', description: 'Sleek minimalist silhouette.' },
  { id: 'hair-short-crop', name: 'Classic Crop', category: 'hair', rarity: 'starter', price: 0, swatch: '#3f2e21', description: 'Layered everyday short crop.' },
  { id: 'hair-classic-sweep', name: 'Side Sweep', category: 'hair', rarity: 'starter', price: 0, swatch: '#8b5e34', description: 'Swept fringe with natural volume.' },
  { id: 'hair-spiky-neon', name: 'Neon Spikes', category: 'hair', rarity: 'common', price: 35, swatch: '#22c55e', accent: '#a3e635', description: 'High-energy sculpted spikes.' },
  { id: 'hair-bob-rose', name: 'Studio Bob', category: 'hair', rarity: 'common', price: 40, swatch: '#ec4899', accent: '#f9a8d4', description: 'Smooth rounded studio bob cut.' },
  { id: 'hair-dreads', name: 'Urban Locs', category: 'hair', rarity: 'rare', price: 55, swatch: '#27272a', accent: '#d4af37', description: 'Textured locs with subtle gold cuffs.' },
  { id: 'hair-mohawk-cyber', name: 'Volt Mohawk', category: 'hair', rarity: 'rare', price: 65, swatch: '#06b6d4', accent: '#38bdf8', description: 'Sharp electric cyber crest.' },
  { id: 'hair-frost-flow', name: 'Glacier Flow', category: 'hair', rarity: 'epic', price: 95, swatch: '#dbeafe', accent: '#60a5fa', description: 'Crystalline swept-back frost locks.' },

  // Shirts
  { id: 'shirt-emerald-tee', name: 'Emerald Tee', category: 'shirt', rarity: 'starter', price: 0, swatch: '#15803d', accent: '#86efac', description: 'Classic Change Club emerald tee.' },
  { id: 'shirt-slate-hoodie', name: 'Slate Hoodie', category: 'shirt', rarity: 'starter', price: 0, swatch: '#334155', accent: '#cbd5e1', description: 'Cozy layered street hoodie.' },
  { id: 'shirt-varsity', name: 'Varsity Jacket', category: 'shirt', rarity: 'common', price: 40, swatch: '#1d4ed8', accent: '#facc15', description: 'Color-blocked collegiate jacket.' },
  { id: 'shirt-tech-vest', name: 'Neon Techwear', category: 'shirt', rarity: 'rare', price: 55, swatch: '#18181b', accent: '#9cfc33', description: 'Tactical harness with neon trim.' },
  { id: 'shirt-flame-jersey', name: 'Flame Jersey', category: 'shirt', rarity: 'rare', price: 60, swatch: '#ea580c', accent: '#fde047', description: 'Bold striped arcade jersey.' },
  { id: 'shirt-doom-armor', name: 'Latverian Plate', category: 'shirt', rarity: 'epic', price: 110, swatch: '#3f6212', accent: '#d4af37', description: 'Metallic emerald & brushed gold armor.' },
  { id: 'shirt-galaxy-suit', name: 'Cosmic Suit', category: 'shirt', rarity: 'mythic', price: 140, swatch: '#4c1d95', accent: '#e879f9', description: 'Starfield woven quantum jacket.' },

  // Pants
  { id: 'pants-dark-jeans', name: 'Dark Denim', category: 'pants', rarity: 'starter', price: 0, swatch: '#1e293b', accent: '#475569', description: 'Reliable dark indigo denim.' },
  { id: 'pants-slate-cargo', name: 'Slate Cargo', category: 'pants', rarity: 'starter', price: 0, swatch: '#3f4b56', accent: '#94a3b8', description: 'Relaxed utility cargo pants.' },
  { id: 'pants-white-joggers', name: 'Cloud Joggers', category: 'pants', rarity: 'common', price: 30, swatch: '#e2e8f0', accent: '#64748b', description: 'Clean athletic fleece joggers.' },
  { id: 'pants-neon-stripes', name: 'Cyber Track', category: 'pants', rarity: 'common', price: 45, swatch: '#18181b', accent: '#22d3ee', description: 'Track pants with glowing side stripe.' },
  { id: 'pants-camo-tactical', name: 'Forest Tact', category: 'pants', rarity: 'rare', price: 55, swatch: '#2b4a2f', accent: '#84cc16', description: 'Rugged woodland cargo gear.' },
  { id: 'pants-gold-greaves', name: 'Gilded Greaves', category: 'pants', rarity: 'epic', price: 95, swatch: '#2f3d28', accent: '#eab308', description: 'Armored boots with brushed gold plates.' },

  // Accessories
  { id: 'acc-none', name: 'None', category: 'accessory', rarity: 'starter', price: 0, swatch: '#334155', description: 'No head/back accessory.' },
  { id: 'acc-beanie', name: 'Cuffed Beanie', category: 'accessory', rarity: 'common', price: 30, swatch: '#f97316', accent: '#fed7aa', description: 'Warm knitted cuffed beanie.' },
  { id: 'acc-shades', name: 'Aviator Shades', category: 'accessory', rarity: 'common', price: 35, swatch: '#eab308', accent: '#0f172a', description: 'Classic gold-rimmed dark aviators.' },
  { id: 'acc-headphones', name: 'Pro Headset', category: 'accessory', rarity: 'rare', price: 50, swatch: '#18181b', accent: '#9cfc33', description: 'Over-ear glowing studio headset.' },
  { id: 'acc-backpack', name: 'Jet Pack', category: 'accessory', rarity: 'rare', price: 65, swatch: '#475569', accent: '#38bdf8', description: 'Dual-thruster orbital booster pack.' },
  { id: 'acc-horns', name: 'Neon Horns', category: 'accessory', rarity: 'rare', price: 70, swatch: '#ef4444', accent: '#fca5a5', description: 'Sculpted crimson cyber horns.' },
  { id: 'acc-halo', name: 'Ember Halo', category: 'accessory', rarity: 'epic', price: 95, swatch: '#facc15', accent: '#4ade80', description: 'Floating emerald-gold ring crown.' },
  { id: 'acc-crown', name: 'Sovereign Crown', category: 'accessory', rarity: 'mythic', price: 130, swatch: '#eab308', accent: '#c084fc', description: 'Jeweled gold royal crown.' },
  { id: 'acc-wings', name: 'Astral Wings', category: 'accessory', rarity: 'mythic', price: 150, swatch: '#a855f7', accent: '#38bdf8', description: 'Twin luminous crystalline wings.' },
];

export const DEFAULT_AVATAR_CONFIG: AvatarConfig3D = {
  skin: 'skin-classic',
  face: 'face-smile',
  hair: 'hair-short-crop',
  shirt: 'shirt-emerald-tee',
  pants: 'pants-dark-jeans',
  accessory: 'acc-none',
};

export const STARTER_AVATAR_ITEM_IDS: string[] = AVATAR_ITEMS.filter(
  (i) => i.price === 0,
).map((i) => i.id);

const ITEM_MAP = new Map<string, AvatarItem3D>(AVATAR_ITEMS.map((i) => [i.id, i]));

export function getAvatarItemById(id: string | null | undefined): AvatarItem3D | undefined {
  if (!id) return undefined;
  return ITEM_MAP.get(id);
}

export function getAvatarItemsByCategory(category: AvatarCategory): AvatarItem3D[] {
  return AVATAR_ITEMS.filter((i) => i.category === category);
}

export function normalizeAvatarConfig(raw?: Partial<AvatarConfig3D> | null): AvatarConfig3D {
  const pick = (slot: AvatarCategory, fallback: string): string => {
    const candidate = raw?.[slot];
    if (typeof candidate === 'string') {
      const item = ITEM_MAP.get(candidate);
      if (item && item.category === slot) return item.id;
    }
    return fallback;
  };
  return {
    skin: pick('skin', DEFAULT_AVATAR_CONFIG.skin),
    face: pick('face', DEFAULT_AVATAR_CONFIG.face),
    hair: pick('hair', DEFAULT_AVATAR_CONFIG.hair),
    shirt: pick('shirt', DEFAULT_AVATAR_CONFIG.shirt),
    pants: pick('pants', DEFAULT_AVATAR_CONFIG.pants),
    accessory: pick('accessory', DEFAULT_AVATAR_CONFIG.accessory),
  };
}

export function getOwnedAvatarItems(profile?: Profile | null): string[] {
  const set = new Set<string>(STARTER_AVATAR_ITEM_IDS);
  if (Array.isArray(profile?.owned_avatar_items)) {
    for (const id of profile.owned_avatar_items) {
      if (typeof id === 'string' && ITEM_MAP.has(id)) set.add(id);
    }
  }
  return Array.from(set);
}

export function isAvatarItemOwned(profile: Profile | null | undefined, itemId: string): boolean {
  const item = ITEM_MAP.get(itemId);
  if (!item) return false;
  if (item.price === 0) return true;
  if (isOwnerProfile(profile)) return true;
  return getOwnedAvatarItems(profile).includes(itemId);
}

export function countPaidUnlocked(profile: Profile | null | undefined): {
  unlocked: number;
  total: number;
} {
  const paid = AVATAR_ITEMS.filter((i) => i.price > 0);
  const owned = new Set(getOwnedAvatarItems(profile));
  const unlocked = isOwnerProfile(profile)
    ? paid.length
    : paid.filter((i) => owned.has(i.id)).length;
  return { unlocked, total: paid.length };
}

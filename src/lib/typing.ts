export interface TypingEntry {
  userId: string;
  name: string;
  updatedAt: number;
}

export interface TypingBroadcastPayload {
  user_id?: string;
  display_name?: string;
  username?: string;
  is_typing?: boolean;
  sub_room_id?: string | null;
}

export const TYPING_STALE_MS = 4500;
export const TYPING_THROTTLE_MS = 1800;
export const TYPING_IDLE_STOP_MS = 2800;

/**
 * Applies an incoming typing broadcast payload to the current typing map.
 * Always ignores events originating from the local user or another sub-room.
 */
export function applyTypingPayload(
  current: Record<string, TypingEntry>,
  payload: TypingBroadcastPayload | null | undefined,
  selfUserId: string,
  activeSubRoomId: string | null,
  now: number,
): Record<string, TypingEntry> {
  if (!payload || typeof payload.user_id !== 'string' || !payload.user_id) {
    return current;
  }
  if (payload.user_id === selfUserId) {
    return current;
  }
  const eventSubRoom = payload.sub_room_id ?? null;
  if (eventSubRoom !== (activeSubRoomId ?? null)) {
    return current;
  }

  if (!payload.is_typing) {
    if (!(payload.user_id in current)) return current;
    const next = { ...current };
    delete next[payload.user_id];
    return next;
  }

  const label = (payload.display_name || payload.username || 'Someone').trim() || 'Someone';
  return {
    ...current,
    [payload.user_id]: {
      userId: payload.user_id,
      name: label,
      updatedAt: now,
    },
  };
}

/**
 * Removes expired typing entries and returns active remote typers ordered oldest-first.
 */
export function getActiveTypingUsers(
  entries: Record<string, TypingEntry>,
  now: number,
  selfUserId: string,
): TypingEntry[] {
  return Object.values(entries)
    .filter((entry) => entry.userId !== selfUserId && now - entry.updatedAt <= TYPING_STALE_MS)
    .sort((a, b) => a.updatedAt - b.updatedAt || a.name.localeCompare(b.name));
}

/**
 * Formats a concise human-readable label for currently typing users.
 */
export function formatTypingLabel(users: TypingEntry[]): string | null {
  if (users.length === 0) return null;
  if (users.length === 1) return `${users[0].name} is typing`;
  if (users.length === 2) return `${users[0].name} and ${users[1].name} are typing`;
  const remaining = users.length - 2;
  return `${users[0].name}, ${users[1].name}, and ${remaining} other${remaining === 1 ? '' : 's'} are typing`;
}

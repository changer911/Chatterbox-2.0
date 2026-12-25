import type { UnreadMap } from '@/hooks/useNotifications';

export type MediaHubTab = 'shorts' | 'music';
export type ExtrasHubTab = 'games' | 'phone' | 'winter';
export type OwnerHubTab = 'abuse' | 'roles' | 'rooms';
export type ProfileEditorTab = 'profile' | 'avatar';
export type NotificationsHubTab = 'notifications' | 'requests';

export interface NotificationBadgeInput {
  pendingRequests: number;
  unreadMap: UnreadMap;
  inviteCount: number;
  bridgeUnread?: number;
}

export function getUnreadMessagesTotal(unreadMap: UnreadMap): number {
  return Object.values(unreadMap).reduce((sum, count) => {
    const n = Number(count);
    return sum + (Number.isFinite(n) && n > 0 ? n : 0);
  }, 0);
}

export function getNotificationsBadgeCount({
  pendingRequests,
  unreadMap,
  inviteCount,
}: NotificationBadgeInput): number {
  const safeRequests = Math.max(0, Math.floor(pendingRequests));
  const safeInvites = Math.max(0, Math.floor(inviteCount));
  return safeRequests + safeInvites + getUnreadMessagesTotal(unreadMap);
}

export function resolveInitialNotificationsTab({
  pendingRequests,
  unreadCount,
  inviteCount,
}: {
  pendingRequests: number;
  unreadCount: number;
  inviteCount: number;
}): NotificationsHubTab {
  if (unreadCount > 0 || inviteCount > 0) {
    return 'notifications';
  }
  if (pendingRequests > 0) {
    return 'requests';
  }
  return 'notifications';
}

export function formatBadgeCount(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  if (count > 99) return '99+';
  return String(Math.floor(count));
}

export const MEDIA_HUB_TABS: { id: MediaHubTab; label: string }[] = [
  { id: 'shorts', label: 'YouTube Shorts' },
  { id: 'music', label: 'Music' },
];

export const EXTRAS_HUB_TABS: { id: ExtrasHubTab; label: string }[] = [
  { id: 'games', label: 'Games' },
  { id: 'phone', label: 'Connect Phone' },
  { id: 'winter', label: 'Winter Update' },
];

export const OWNER_HUB_TABS: { id: OwnerHubTab; label: string }[] = [
  { id: 'abuse', label: 'Admin Abuse' },
  { id: 'roles', label: 'Roles & Access' },
  { id: 'rooms', label: 'All Rooms' },
];

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXTRAS_HUB_TABS,
  MEDIA_HUB_TABS,
  OWNER_HUB_TABS,
  formatBadgeCount,
  getNotificationsBadgeCount,
  getUnreadMessagesTotal,
  resolveInitialNotificationsTab,
} from './navigationHub';

test('getUnreadMessagesTotal sums only positive finite counts', () => {
  assert.equal(getUnreadMessagesTotal({ a: 2, b: 5, c: 0, d: -3 }), 7);
  assert.equal(getUnreadMessagesTotal({}), 0);
});

test('getNotificationsBadgeCount aggregates requests, invites, and unread messages', () => {
  assert.equal(
    getNotificationsBadgeCount({
      pendingRequests: 2,
      inviteCount: 1,
      unreadMap: { general: 4, dm1: 3 },
    }),
    10,
  );
  assert.equal(
    getNotificationsBadgeCount({
      pendingRequests: 0,
      inviteCount: 0,
      unreadMap: {},
    }),
    0,
  );
});

test('resolveInitialNotificationsTab prioritizes notifications when messages or invites exist', () => {
  assert.equal(
    resolveInitialNotificationsTab({ pendingRequests: 2, unreadCount: 3, inviteCount: 0 }),
    'notifications',
  );
  assert.equal(
    resolveInitialNotificationsTab({ pendingRequests: 2, unreadCount: 0, inviteCount: 1 }),
    'notifications',
  );
  assert.equal(
    resolveInitialNotificationsTab({ pendingRequests: 2, unreadCount: 0, inviteCount: 0 }),
    'requests',
  );
  assert.equal(
    resolveInitialNotificationsTab({ pendingRequests: 0, unreadCount: 0, inviteCount: 0 }),
    'notifications',
  );
});

test('formatBadgeCount hides zero and caps large numbers at 99+', () => {
  assert.equal(formatBadgeCount(0), null);
  assert.equal(formatBadgeCount(-2), null);
  assert.equal(formatBadgeCount(7), '7');
  assert.equal(formatBadgeCount(99), '99');
  assert.equal(formatBadgeCount(120), '99+');
});

test('hub tab definitions expose the exact requested tabs', () => {
  assert.deepEqual(
    MEDIA_HUB_TABS.map((t) => t.id),
    ['shorts', 'music'],
  );
  assert.deepEqual(
    EXTRAS_HUB_TABS.map((t) => t.id),
    ['games', 'phone', 'winter'],
  );
  assert.deepEqual(
    OWNER_HUB_TABS.map((t) => t.id),
    ['abuse', 'roles', 'rooms'],
  );
});

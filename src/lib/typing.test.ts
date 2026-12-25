import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTypingPayload,
  formatTypingLabel,
  getActiveTypingUsers,
  TYPING_STALE_MS,
  type TypingEntry,
} from './typing.ts';

describe('typing indicator helpers', () => {
  it('ignores local user typing broadcasts', () => {
    const start: Record<string, TypingEntry> = {};
    const next = applyTypingPayload(
      start,
      { user_id: 'self', username: 'Me', is_typing: true, sub_room_id: null },
      'self',
      null,
      1000,
    );
    assert.deepEqual(next, {});
  });

  it('ignores typing events from a different sub-room', () => {
    const next = applyTypingPayload(
      {},
      { user_id: 'u2', display_name: 'Rohan', is_typing: true, sub_room_id: 'sub-b' },
      'self',
      'sub-a',
      1000,
    );
    assert.deepEqual(next, {});
  });

  it('adds and clears a remote user cleanly', () => {
    const added = applyTypingPayload(
      {},
      { user_id: 'u2', display_name: 'Rohan', is_typing: true, sub_room_id: 'sub-a' },
      'self',
      'sub-a',
      2000,
    );
    assert.equal(added.u2?.name, 'Rohan');
    assert.equal(added.u2?.updatedAt, 2000);

    const cleared = applyTypingPayload(
      added,
      { user_id: 'u2', is_typing: false, sub_room_id: 'sub-a' },
      'self',
      'sub-a',
      2500,
    );
    assert.deepEqual(cleared, {});
  });

  it('prunes stale entries past TYPING_STALE_MS', () => {
    const entries: Record<string, TypingEntry> = {
      old: { userId: 'old', name: 'Old', updatedAt: 1000 },
      fresh: { userId: 'fresh', name: 'Fresh', updatedAt: 1000 + TYPING_STALE_MS },
    };
    const active = getActiveTypingUsers(entries, 1000 + TYPING_STALE_MS + 100, 'self');
    assert.deepEqual(
      active.map((u) => u.userId),
      ['fresh'],
    );
  });

  it('formats 0, 1, 2, 3, and 4+ typing users naturally', () => {
    assert.equal(formatTypingLabel([]), null);
    assert.equal(
      formatTypingLabel([{ userId: '1', name: 'Alice', updatedAt: 1 }]),
      'Alice is typing',
    );
    assert.equal(
      formatTypingLabel([
        { userId: '1', name: 'Alice', updatedAt: 1 },
        { userId: '2', name: 'Bob', updatedAt: 2 },
      ]),
      'Alice and Bob are typing',
    );
    assert.equal(
      formatTypingLabel([
        { userId: '1', name: 'Alice', updatedAt: 1 },
        { userId: '2', name: 'Bob', updatedAt: 2 },
        { userId: '3', name: 'Carol', updatedAt: 3 },
      ]),
      'Alice, Bob, and 1 other are typing',
    );
    assert.equal(
      formatTypingLabel([
        { userId: '1', name: 'Alice', updatedAt: 1 },
        { userId: '2', name: 'Bob', updatedAt: 2 },
        { userId: '3', name: 'Carol', updatedAt: 3 },
        { userId: '4', name: 'Dan', updatedAt: 4 },
      ]),
      'Alice, Bob, and 2 others are typing',
    );
  });
});

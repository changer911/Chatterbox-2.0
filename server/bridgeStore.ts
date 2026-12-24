import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type BridgePlatform = 'whatsapp' | 'discord' | 'replit';

export interface PlatformConnectionConfig {
  enabled: boolean;
  handle: string;
  label: string;
  lastReceivedAt: string | null;
}

export interface UserBridgeRecord {
  userId: string;
  bridgeId: string;
  secretHash: string | null;
  phoneNumber: string | null;
  phoneVerified: boolean;
  phoneOtpHash: string | null;
  phoneOtpExpiresAt: number | null;
  phoneOtpAttempts: number;
  platforms: Record<BridgePlatform, PlatformConnectionConfig>;
  updatedAt: string;
}

export interface BridgeMessageRecord {
  id: string;
  userId: string;
  platform: BridgePlatform;
  sender: string;
  senderHandle: string | null;
  channel: string | null;
  text: string;
  externalId: string | null;
  read: boolean;
  isTest: boolean;
  receivedAt: string;
}

interface BridgeDbShape {
  bridges: Record<string, UserBridgeRecord>; // userId -> record
  messages: BridgeMessageRecord[];
}

const MAX_MESSAGES_PER_USER = 200;
const MAX_TOTAL_MESSAGES = 2000;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

export function normalizePhoneE164(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s().-]+/g, '');
  if (!cleaned) return null;
  const candidate = cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
  if (!/^\+[1-9]\d{6,14}$/.test(candidate)) {
    return null;
  }
  return candidate;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function constantTimeMatchHex(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function createBridgeStore(dataDir: string) {
  const filePath = path.join(dataDir, 'bridge-store.json');

  const load = (): BridgeDbShape => {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<BridgeDbShape>;
        return {
          bridges: parsed.bridges && typeof parsed.bridges === 'object' ? parsed.bridges : {},
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        };
      }
    } catch {
      // Fallback to empty store
    }
    return { bridges: {}, messages: [] };
  };

  let db: BridgeDbShape = load();

  const save = () => {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist bridge store:', err);
    }
  };

  const ensureBridge = (userId: string): { record: UserBridgeRecord; generatedSecret?: string } => {
    const existing = db.bridges[userId];
    if (existing) {
      // Guarantee all platform keys exist
      existing.platforms = {
        whatsapp: existing.platforms?.whatsapp || {
          enabled: false,
          handle: '',
          label: 'WhatsApp',
          lastReceivedAt: null,
        },
        discord: existing.platforms?.discord || {
          enabled: false,
          handle: '',
          label: 'Discord',
          lastReceivedAt: null,
        },
        replit: existing.platforms?.replit || {
          enabled: false,
          handle: '',
          label: 'Replit',
          lastReceivedAt: null,
        },
      };
      return { record: existing };
    }

    const secret = crypto.randomBytes(24).toString('hex');
    const record: UserBridgeRecord = {
      userId,
      bridgeId: `br_${crypto.randomBytes(10).toString('hex')}`,
      secretHash: sha256Hex(secret),
      phoneNumber: null,
      phoneVerified: false,
      phoneOtpHash: null,
      phoneOtpExpiresAt: null,
      phoneOtpAttempts: 0,
      platforms: {
        whatsapp: { enabled: false, handle: '', label: 'WhatsApp', lastReceivedAt: null },
        discord: { enabled: false, handle: '', label: 'Discord', lastReceivedAt: null },
        replit: { enabled: false, handle: '', label: 'Replit', lastReceivedAt: null },
      },
      updatedAt: new Date().toISOString(),
    };
    db.bridges[userId] = record;
    save();
    return { record, generatedSecret: secret };
  };

  const findByBridgeId = (bridgeId: string): UserBridgeRecord | null => {
    const clean = bridgeId.trim();
    if (!clean) return null;
    for (const rec of Object.values(db.bridges)) {
      if (rec.bridgeId === clean) return rec;
    }
    return null;
  };

  const verifyBridgeSecret = (record: UserBridgeRecord, providedSecret: string): boolean => {
    if (!record.secretHash || !providedSecret) return false;
    const providedHash = sha256Hex(providedSecret.trim());
    return constantTimeMatchHex(record.secretHash, providedHash);
  };

  const rotateSecret = (userId: string) => {
    const { record } = ensureBridge(userId);
    const secret = crypto.randomBytes(24).toString('hex');
    record.secretHash = sha256Hex(secret);
    record.updatedAt = new Date().toISOString();
    save();
    return { bridgeId: record.bridgeId, secret };
  };

  const toPublicState = (userId: string, baseUrl: string) => {
    const { record, generatedSecret } = ensureBridge(userId);
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const messages = db.messages.filter((m) => m.userId === userId);
    const unreadCount = messages.filter((m) => !m.read).length;

    return {
      bridgeId: record.bridgeId,
      hasSecret: Boolean(record.secretHash),
      initialSecret: generatedSecret ?? null,
      phoneNumber: record.phoneNumber,
      phoneVerified: record.phoneVerified,
      hasPendingOtp: Boolean(
        record.phoneOtpHash && record.phoneOtpExpiresAt && record.phoneOtpExpiresAt > Date.now(),
      ),
      platforms: record.platforms,
      webhooks: {
        whatsapp: `${cleanBase}/api/bridge/webhook/whatsapp/${record.bridgeId}`,
        discord: `${cleanBase}/api/bridge/webhook/discord/${record.bridgeId}`,
        replit: `${cleanBase}/api/bridge/webhook/replit/${record.bridgeId}`,
      },
      unreadCount,
      messages,
      updatedAt: record.updatedAt,
    };
  };

  const setPhoneNumber = (userId: string, rawPhone: string, createOtp: boolean) => {
    const { record } = ensureBridge(userId);
    if (!rawPhone.trim()) {
      record.phoneNumber = null;
      record.phoneVerified = false;
      record.phoneOtpHash = null;
      record.phoneOtpExpiresAt = null;
      record.phoneOtpAttempts = 0;
      record.updatedAt = new Date().toISOString();
      save();
      return { ok: true as const, phoneNumber: null, otpCode: null };
    }
    const normalized = normalizePhoneE164(rawPhone);
    if (!normalized) {
      return {
        ok: false as const,
        error: 'Enter a valid phone number in international format (e.g. +14155550199 or +919876543210).',
      };
    }
    const changed = record.phoneNumber !== normalized;
    record.phoneNumber = normalized;
    if (changed) {
      record.phoneVerified = false;
    }
    // Automatically reflect linked phone number on WhatsApp handle if empty
    if (!record.platforms.whatsapp.handle) {
      record.platforms.whatsapp.handle = normalized;
    }

    let otpCode: string | null = null;
    if (createOtp) {
      otpCode = String(crypto.randomInt(100000, 999999));
      record.phoneOtpHash = sha256Hex(otpCode);
      record.phoneOtpExpiresAt = Date.now() + OTP_TTL_MS;
      record.phoneOtpAttempts = 0;
    }
    record.updatedAt = new Date().toISOString();
    save();
    return { ok: true as const, phoneNumber: normalized, otpCode };
  };

  const verifyPhoneOtp = (userId: string, code: string) => {
    const { record } = ensureBridge(userId);
    if (!record.phoneNumber) {
      return { ok: false as const, error: 'Save a phone number first.' };
    }
    if (!record.phoneOtpHash || !record.phoneOtpExpiresAt || record.phoneOtpExpiresAt <= Date.now()) {
      return { ok: false as const, error: 'Verification code expired. Request a new code.' };
    }
    if (record.phoneOtpAttempts >= OTP_MAX_ATTEMPTS) {
      record.phoneOtpHash = null;
      record.phoneOtpExpiresAt = null;
      save();
      return { ok: false as const, error: 'Too many attempts. Request a new verification code.' };
    }
    const cleanCode = code.trim().replace(/\s+/g, '');
    if (!constantTimeMatchHex(record.phoneOtpHash, sha256Hex(cleanCode))) {
      record.phoneOtpAttempts += 1;
      save();
      return { ok: false as const, error: 'Incorrect verification code.' };
    }
    record.phoneVerified = true;
    record.phoneOtpHash = null;
    record.phoneOtpExpiresAt = null;
    record.phoneOtpAttempts = 0;
    record.updatedAt = new Date().toISOString();
    save();
    return { ok: true as const, phoneNumber: record.phoneNumber };
  };

  const updatePlatform = (
    userId: string,
    platform: BridgePlatform,
    updates: { enabled?: boolean; handle?: string; label?: string },
  ) => {
    const { record } = ensureBridge(userId);
    const current = record.platforms[platform];
    record.platforms[platform] = {
      ...current,
      enabled: typeof updates.enabled === 'boolean' ? updates.enabled : current.enabled,
      handle:
        typeof updates.handle === 'string' ? updates.handle.trim().slice(0, 80) : current.handle,
      label:
        typeof updates.label === 'string' && updates.label.trim()
          ? updates.label.trim().slice(0, 40)
          : current.label,
    };
    record.updatedAt = new Date().toISOString();
    save();
    return record.platforms[platform];
  };

  const appendMessage = (input: {
    userId: string;
    platform: BridgePlatform;
    sender: string;
    senderHandle?: string | null;
    channel?: string | null;
    text: string;
    externalId?: string | null;
    isTest?: boolean;
  }): BridgeMessageRecord => {
    const nowIso = new Date().toISOString();
    const record: BridgeMessageRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      platform: input.platform,
      sender: input.sender.trim().slice(0, 80) || 'External Contact',
      senderHandle: input.senderHandle ? input.senderHandle.trim().slice(0, 80) : null,
      channel: input.channel ? input.channel.trim().slice(0, 80) : null,
      text: input.text.trim().slice(0, 2000),
      externalId: input.externalId ? input.externalId.trim().slice(0, 120) : null,
      read: false,
      isTest: Boolean(input.isTest),
      receivedAt: nowIso,
    };

    const bridge = db.bridges[input.userId];
    if (bridge && bridge.platforms[input.platform]) {
      bridge.platforms[input.platform].lastReceivedAt = nowIso;
      bridge.updatedAt = nowIso;
    }

    db.messages.unshift(record);
    // Cap per user
    let userCount = 0;
    db.messages = db.messages.filter((m) => {
      if (m.userId !== input.userId) return true;
      userCount += 1;
      return userCount <= MAX_MESSAGES_PER_USER;
    });
    if (db.messages.length > MAX_TOTAL_MESSAGES) {
      db.messages = db.messages.slice(0, MAX_TOTAL_MESSAGES);
    }
    save();
    return record;
  };

  const markRead = (userId: string, messageId: string | 'all') => {
    let updated = 0;
    for (const msg of db.messages) {
      if (msg.userId !== userId) continue;
      if (messageId === 'all' || msg.id === messageId) {
        if (!msg.read) {
          msg.read = true;
          updated += 1;
        }
      }
    }
    if (updated > 0) save();
    return updated;
  };

  const deleteMessage = (userId: string, messageId: string) => {
    const idx = db.messages.findIndex((m) => m.id === messageId && m.userId === userId);
    if (idx < 0) return false;
    db.messages.splice(idx, 1);
    save();
    return true;
  };

  const clearMessages = (userId: string, platform?: BridgePlatform) => {
    const prevLen = db.messages.length;
    db.messages = db.messages.filter((m) => {
      if (m.userId !== userId) return true;
      if (platform && m.platform !== platform) return true;
      return false;
    });
    const removed = prevLen - db.messages.length;
    if (removed > 0) save();
    return removed;
  };

  return {
    ensureBridge,
    findByBridgeId,
    verifyBridgeSecret,
    rotateSecret,
    toPublicState,
    setPhoneNumber,
    verifyPhoneOtp,
    updatePlatform,
    appendMessage,
    markRead,
    deleteMessage,
    clearMessages,
  };
}

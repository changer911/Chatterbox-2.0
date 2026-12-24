import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'fs';
import http from 'node:http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';
import { createLiveDbStore } from './server/liveDbStore.ts';
import { createGamesStore, ALLOWED_GAME_CATEGORIES, MAX_GAME_CODE_LENGTH } from './server/gamesStore.ts';
import { createHolidayStore } from './server/holidayStore.ts';
import {
  createBridgeStore,
  type BridgeMessageRecord,
  type BridgePlatform,
} from './server/bridgeStore.ts';
import {
  ALLOWED_BOT_IDS,
  ALLOWED_REPLY_STYLES,
  buildChatbotSystemInstruction,
  type ServerChatbotId,
  type ServerReplyStyle,
} from './server/chatbotPrompts.ts';
import {
  FALLBACK_MARVEL_SHORTS,
  FALLBACK_MIXED_SHORTS,
  SHORTS_PRESETS,
  channelIdToShortsPlaylistId,
  extractYouTubeVideoId,
  isValidChannelId,
  isValidVideoId,
  makeShortVideo,
  parseIsoDurationSeconds,
  parseYouTubeAtomFeed,
  parseYouTubeShortsHtml,
  validateYouTubeHandle,
  type ShortVideo,
  type ShortsCategory,
} from './src/lib/youtubeShorts.ts';
import { isValidBearerTokenFormat } from './src/lib/security.ts';
import {
  createOwnerAuthStore,
  verifyTimingSafeString,
} from './src/lib/ownerAuthStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_OUTBOUND_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'www.googleapis.com',
]);

const ownerAuthStore = createOwnerAuthStore({
  storeFilePath: path.resolve(__dirname, '.data', 'owner-auth.json'),
  getEnvPasscode: () => '',
});
const ownerAuthFailures = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ownerAuthFailures.get(ip);
  if (!entry || entry.resetAt <= now) {
    return true;
  }
  return entry.count < 15;
}

function recordAuthFailure(ip: string): void {
  const now = Date.now();
  const entry = ownerAuthFailures.get(ip);
  if (!entry || entry.resetAt <= now) {
    ownerAuthFailures.set(ip, { count: 1, resetAt: now + 60_000 });
  } else {
    entry.count += 1;
  }
}

function clearAuthFailures(ip: string): void {
  ownerAuthFailures.delete(ip);
}

const CHANNEL_CACHE_TTL_MS = 15 * 60 * 1000;
const STALE_CACHE_MAX_MS = 60 * 60 * 1000;
const channelFeedCache = new Map<
  string,
  { items: ShortVideo[]; channelName: string; expiresAt: number; staleUntil: number }
>();

function assertSafeOutboundUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' || !ALLOWED_OUTBOUND_HOSTS.has(parsed.hostname)) {
    throw new Error('Blocked outbound host');
  }
  return parsed;
}

async function fetchWithTimeout(
  url: string,
  timeoutMs = 5500,
  extraHeaders?: Record<string, string>,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let currentUrl = assertSafeOutboundUrl(url).toString();
    for (let hop = 0; hop <= 2; hop++) {
      const res = await fetch(currentUrl, {
        signal: controller.signal,
        redirect: 'manual',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; TheChangeChat/1.0)',
          'Accept-Language': 'en-US,en;q=0.9',
          Accept: 'application/atom+xml, application/xml, text/html, application/json',
          ...(extraHeaders || {}),
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location || hop === 2) return res;
        const resolved = new URL(location, currentUrl).toString();
        currentUrl = assertSafeOutboundUrl(resolved).toString();
        continue;
      }
      return res;
    }
    throw new Error('Too many redirects');
  } finally {
    clearTimeout(timer);
  }
}

async function resolveChannelIdFromHandle(handle: string): Promise<string | null> {
  const safeHandle = validateYouTubeHandle(handle);
  if (!safeHandle) return null;

  const preset = SHORTS_PRESETS.find(
    (p) => p.handle.replace(/^@/, '').toLowerCase() === safeHandle.toLowerCase(),
  );
  if (preset) return preset.channelId;

  const res = await fetchWithTimeout(`https://www.youtube.com/@${encodeURIComponent(safeHandle)}`);
  if (!res.ok) return null;
  const html = await res.text();
  const match = html.match(/"externalId":"(UC[A-Za-z0-9_-]{10,40})"/);
  return match ? match[1] : null;
}

async function refreshShortsForChannel(
  channelId: string,
  category: ShortsCategory,
  categoryLabel: string,
): Promise<{
  items: ShortVideo[];
  channelName: string;
}> {
  const cacheKey = `${channelId}:${category}`;
  const now = Date.now();

  // Primary: channel /shorts HTML returns ~45-49 Shorts per channel
  try {
    const htmlRes = await fetchWithTimeout(
      `https://www.youtube.com/channel/${encodeURIComponent(channelId)}/shorts`,
    );
    if (htmlRes.ok) {
      const html = await htmlRes.text();
      const parsed = parseYouTubeShortsHtml(html, 'YouTube', category, categoryLabel);
      if (parsed.items.length > 0) {
        channelFeedCache.set(cacheKey, {
          items: parsed.items,
          channelName: parsed.channelName,
          expiresAt: now + CHANNEL_CACHE_TTL_MS,
          staleUntil: now + STALE_CACHE_MAX_MS,
        });
        return parsed;
      }
    }
  } catch {
    // Fall back to Atom XML feed below
  }

  // Fallback: UUSH Shorts playlist or channel Atom XML feed
  const shortsPlaylist = channelIdToShortsPlaylistId(channelId);
  const feedUrls = shortsPlaylist
    ? [
        `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(shortsPlaylist)}`,
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
      ]
    : [`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`];

  for (const feedUrl of feedUrls) {
    try {
      const res = await fetchWithTimeout(feedUrl);
      if (!res.ok) continue;
      const xml = await res.text();
      const authorMatch = xml.match(/<feed[\s\S]*?<author>\s*<name>([\s\S]*?)<\/name>/);
      const feedChannelName = authorMatch ? authorMatch[1].trim() : '';
      const resolvedLabel =
        categoryLabel === 'Creator' && feedChannelName ? feedChannelName : categoryLabel;
      const items = parseYouTubeAtomFeed(
        xml,
        feedChannelName || 'YouTube',
        category,
        resolvedLabel,
      );
      if (items.length > 0) {
        const channelName = items[0].author || feedChannelName || 'YouTube';
        channelFeedCache.set(cacheKey, {
          items,
          channelName,
          expiresAt: now + CHANNEL_CACHE_TTL_MS,
          staleUntil: now + STALE_CACHE_MAX_MS,
        });
        return { items, channelName };
      }
    } catch {
      // Try next feed URL
    }
  }

  return { items: [], channelName: 'YouTube' };
}

async function fetchShortsForChannel(
  channelId: string,
  category: ShortsCategory = 'custom',
  categoryLabel = 'Creator',
): Promise<{
  items: ShortVideo[];
  channelName: string;
}> {
  const cacheKey = `${channelId}:${category}`;
  const cached = channelFeedCache.get(cacheKey);
  const now = Date.now();
  if (cached) {
    if (cached.expiresAt > now) {
      return { items: cached.items, channelName: cached.channelName };
    }
    if (cached.staleUntil > now) {
      // Serve immediately and refresh in background
      void refreshShortsForChannel(channelId, category, categoryLabel);
      return { items: cached.items, channelName: cached.channelName };
    }
  }

  return refreshShortsForChannel(channelId, category, categoryLabel);
}

let activeMixedFetch: Promise<{ source: 'live' | 'fallback'; items: ShortVideo[] }> | null = null;
let cachedMixedResponse: { source: 'live' | 'fallback'; items: ShortVideo[]; expiresAt: number } | null = null;

async function fetchMixedShortsPool(): Promise<{
  source: 'live' | 'fallback';
  items: ShortVideo[];
}> {
  if (cachedMixedResponse && cachedMixedResponse.expiresAt > Date.now()) {
    return { source: cachedMixedResponse.source, items: cachedMixedResponse.items };
  }
  if (activeMixedFetch) return activeMixedFetch;

  activeMixedFetch = (async () => {
    const seen = new Set<string>();
    const combined: ShortVideo[] = [];
    const BATCH_SIZE = 13;

    for (let i = 0; i < SHORTS_PRESETS.length; i += BATCH_SIZE) {
      const chunk = SHORTS_PRESETS.slice(i, i + BATCH_SIZE);
      const settled = await Promise.allSettled(
        chunk.map((preset) =>
          fetchShortsForChannel(preset.channelId, preset.id, preset.label),
        ),
      );

      for (const result of settled) {
        if (result.status !== 'fulfilled') continue;
        for (const item of result.value.items) {
          if (!seen.has(item.videoId)) {
            seen.add(item.videoId);
            combined.push(item);
          }
        }
      }
    }

    if (combined.length > 0) {
      cachedMixedResponse = {
        source: 'live',
        items: combined,
        expiresAt: Date.now() + 5 * 60 * 1000,
      };
      return { source: 'live' as const, items: combined };
    }

    return { source: 'fallback' as const, items: FALLBACK_MIXED_SHORTS };
  })();

  try {
    return await activeMixedFetch;
  } finally {
    activeMixedFetch = null;
  }
}

async function fetchSingleShortMetadata(videoId: string): Promise<ShortVideo> {
  try {
    const target = `https://www.youtube.com/shorts/${encodeURIComponent(videoId)}`;
    const res = await fetchWithTimeout(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(target)}&format=json`,
      4500,
    );
    if (res.ok) {
      const data = (await res.json()) as { title?: string; author_name?: string };
      return makeShortVideo(
        videoId,
        data.title || 'YouTube Short',
        data.author_name || 'YouTube Creator',
        '',
        'custom',
        data.author_name || 'Shared Clip',
      );
    }
  } catch {
    // Fallback to minimal Short card if oEmbed fails
  }
  return makeShortVideo(videoId, 'Shared YouTube Short', 'YouTube', '', 'custom', 'Shared Clip');
}

const claimedTokenSecret = crypto.randomBytes(32);

function issueOwnerToken(): string {
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const sig = crypto
    .createHmac('sha256', claimedTokenSecret)
    .update(payload)
    .digest('hex');
  return `${payload}.${sig}`;
}

function verifyOwnerToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Date.now() || !nonce || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', claimedTokenSecret)
    .update(`${expStr}.${nonce}`)
    .digest('hex');
  return verifyTimingSafeString(sig, expectedSig);
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=*, display-capture=*, geolocation=(), microphone=*');
    next();
  });
  const liveDbStore = createLiveDbStore({
    dataDir: path.resolve(__dirname, '.data'),
  });
  const gamesStore = createGamesStore(path.resolve(__dirname, '.data'));
  const holidayStore = createHolidayStore(path.resolve(__dirname, '.data'));
  const bridgeStore = createBridgeStore(path.resolve(__dirname, '.data'));
  let pushBridgeMessageToUser: (userId: string, msg: BridgeMessageRecord) => void = () => {};

  const getPublicAppBaseUrl = (req: express.Request): string => {
    const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
      return envUrl;
    }
    const protoHeader = typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim()
      : req.protocol || 'http';
    const hostHeader = typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : req.get('host') || `localhost:${PORT}`;
    return `${protoHeader}://${hostHeader}`.replace(/\/+$/, '');
  };

  const getBearerToken = (req: express.Request): string | null => {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : null;
  };

  // Large JSON parser exclusively for authenticated media uploads (up to 5MB binary -> ~7MB base64 JSON)
  app.post('/api/live/upload', express.json({ limit: '8mb' }), (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const origin = req.headers.origin;
    if (origin) {
      const appUrl = (process.env.APP_URL || '').replace(/\/+$/, '');
      const allowed =
        (appUrl && origin === appUrl) ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
        /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(run\.app|aistudio\.google\.com)$/.test(origin);
      if (!allowed) {
        res.status(403).json({ error: 'Forbidden origin' });
        return;
      }
    }
    const token = getBearerToken(req);
    const bucket = typeof req.body?.bucket === 'string' ? req.body.bucket : '';
    const filePath = typeof req.body?.path === 'string' ? req.body.path : '';
    const bytesBase64 = typeof req.body?.bytesBase64 === 'string' ? req.body.bytesBase64 : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'application/octet-stream';
    if (!bucket || !filePath || !bytesBase64) {
      res.status(400).json({ error: 'Missing upload fields.' });
      return;
    }
    const result = liveDbStore.saveUpload(token, bucket, filePath, bytesBase64, mimeType);
    if (!result.ok) {
      res.status(result.error === 'Not authenticated' ? 401 : 400).json({ error: result.error });
      return;
    }
    res.json({ data: { path: result.path, publicUrl: result.publicUrl }, error: null });
  });

  app.get('/api/live/media/:key', (req, res) => {
    const key = typeof req.params['key'] === 'string' ? req.params['key'] : '';
    const media = liveDbStore.getUploadedMedia(key);
    if (!media) {
      res.status(404).send('Not found');
      return;
    }
    if (media.mime === 'image/svg+xml' || media.mime === 'text/html') {
      res.status(415).send('Unsupported media type');
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.type(media.mime).send(media.buffer);
  });

  app.use(express.json({ limit: '64kb' }));

  app.post('/api/live/auth/signup', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = liveDbStore.signUp(username, password);
    if ('error' in result && result.error) {
      res.status(400).json({ data: { user: null, session: null }, error: { message: result.error } });
      return;
    }
    res.json({ data: { user: result.user, session: result.session }, error: null });
  });

  app.post('/api/live/auth/signin', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const lowerEmail = email.trim().toLowerCase();
    if (lowerEmail === 'owner' || lowerEmail === 'owner@chat.local') {
      const check = ownerAuthStore.verifyPassword(password);
      if (!check.ok) {
        if (check.reason === 'unclaimed') {
          res.status(409).json({
            data: { user: null, session: null },
            error: { message: 'Owner password has not been set up yet.' },
          });
          return;
        }
        res.status(401).json({
          data: { user: null, session: null },
          error: { message: 'Invalid login credentials' },
        });
        return;
      }
      const ownerRes = liveDbStore.signInVerifiedOwner();
      if ('error' in ownerRes && ownerRes.error) {
        res.status(500).json({ data: { user: null, session: null }, error: { message: ownerRes.error } });
        return;
      }
      res.json({ data: { user: ownerRes.user, session: ownerRes.session }, error: null });
      return;
    }
    const result = liveDbStore.signInWithPassword(email, password);
    if ('error' in result && result.error) {
      res.status(401).json({ data: { user: null, session: null }, error: { message: result.error } });
      return;
    }
    res.json({ data: { user: result.user, session: result.session }, error: null });
  });

  app.post('/api/live/auth/owner-signin', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ownerToken = typeof req.body?.ownerToken === 'string' ? req.body.ownerToken : '';
    if (!ownerToken || !verifyOwnerToken(ownerToken)) {
      res.status(401).json({ error: 'Valid owner verification token required.' });
      return;
    }
    const result = liveDbStore.signInVerifiedOwner();
    if ('error' in result && result.error) {
      res.status(500).json({ error: result.error });
      return;
    }
    res.json({ session: result.session, user: result.user });
  });

  app.post('/api/live/auth/signin-by-id', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const loginId = typeof req.body?.loginId === 'string' ? req.body.loginId : '';
    const result = liveDbStore.signInById(loginId);
    if ('error' in result && result.error) {
      res.status(401).json({ error: result.error });
      return;
    }
    res.json({ session: result.session, user: result.user });
  });

  app.post('/api/live/auth/signout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    liveDbStore.signOut(token);
    res.json({ error: null });
  });

  app.get('/api/live/auth/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const { session } = liveDbStore.getSession(token);
    res.json({ data: { session }, error: null });
  });

  app.post('/api/live/auth/update-password', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = liveDbStore.updateUserPassword(token, password);
    if ('error' in result && result.error) {
      res.status(400).json({ data: { user: null }, error: { message: result.error } });
      return;
    }
    res.json({ data: { user: result.user }, error: null });
  });

  app.post('/api/live/query', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const result = liveDbStore.executeQuery(token, req.body);
    res.json(result);
  });

  app.post('/api/live/rpc', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const fn = typeof req.body?.fn === 'string' ? req.body.fn : '';
    const params = req.body?.params && typeof req.body.params === 'object' ? req.body.params : {};
    const result = liveDbStore.executeRpc(token, fn, params);
    res.json(result);
  });

  app.get('/api/auth/owner-status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(ownerAuthStore.getStatus());
  });

  app.post('/api/auth/owner-claim', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = ownerAuthStore.claimPassword(password);
    if (!result.ok) {
      res.status(result.reason === 'already_configured' ? 409 : 400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, ownerToken: issueOwnerToken() });
  });

  app.post('/api/auth/owner-verify', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = req.ip || 'local';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 128) {
      res.status(400).json({ error: 'Invalid login credentials' });
      return;
    }

    const result = ownerAuthStore.verifyPassword(password);
    if (!result.ok) {
      if (result.reason === 'unclaimed') {
        res.status(409).json({
          error: 'Owner password has not been set up yet.',
          needsClaim: true,
        });
        return;
      }
      recordAuthFailure(ip);
      res.status(401).json({ error: 'Invalid login credentials' });
      return;
    }
    clearAuthFailures(ip);
    res.json({ ok: true, ownerToken: issueOwnerToken() });
  });

  app.post('/api/auth/owner-change', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = match ? match[1].trim() : '';
    if (!token || !verifyOwnerToken(token)) {
      res.status(401).json({ error: 'Sign in as owner before changing the owner password.' });
      return;
    }
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const result = ownerAuthStore.changePassword(newPassword);
    if (!result.ok) {
      res.status(result.reason === 'env_managed' ? 403 : 400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/shorts', async (req, res) => {
    const videoQuery = typeof req.query.video === 'string' ? req.query.video.trim() : '';
    const handleQuery = typeof req.query.handle === 'string' ? req.query.handle.trim() : '';
    const channelQuery = typeof req.query.channelId === 'string' ? req.query.channelId.trim() : '';
    const modeQuery = typeof req.query.mode === 'string' ? req.query.mode.trim() : '';

    if (
      videoQuery.length > 300 ||
      handleQuery.length > 300 ||
      channelQuery.length > 100 ||
      modeQuery.length > 40
    ) {
      res.status(400).json({ error: 'Query parameter is too long.' });
      return;
    }

    if (videoQuery) {
      const videoId = extractYouTubeVideoId(videoQuery);
      if (!videoId) {
        res.status(400).json({ error: 'Please enter a valid YouTube or Shorts link.' });
        return;
      }
      const [item, mixed] = await Promise.all([
        fetchSingleShortMetadata(videoId),
        fetchMixedShortsPool(),
      ]);
      const rest = mixed.items.filter((v) => v.videoId !== item.videoId);
      res.json({
        source: 'live',
        channelTitle: item.author,
        items: [item, ...rest],
      });
      return;
    }

    if (modeQuery === 'mixed' || (!channelQuery && !handleQuery)) {
      const mixed = await fetchMixedShortsPool();
      res.json({
        source: mixed.source,
        channelTitle: 'Mixed Personalized Shorts',
        items: mixed.items,
      });
      return;
    }

    let targetChannelId = SHORTS_PRESETS[0].channelId;
    let targetLabel = SHORTS_PRESETS[0].label;
    let targetCategory: ShortsCategory = SHORTS_PRESETS[0].id;

    if (channelQuery) {
      if (!isValidChannelId(channelQuery)) {
        res.status(400).json({ error: 'Invalid YouTube channel ID.' });
        return;
      }
      targetChannelId = channelQuery;
      const preset = SHORTS_PRESETS.find((p) => p.channelId === channelQuery);
      targetLabel = preset ? preset.label : 'YouTube Channel';
      targetCategory = preset ? preset.id : 'custom';
    } else if (handleQuery) {
      const maybeVideo = extractYouTubeVideoId(handleQuery);
      if (maybeVideo) {
        const [item, mixed] = await Promise.all([
          fetchSingleShortMetadata(maybeVideo),
          fetchMixedShortsPool(),
        ]);
        const rest = mixed.items.filter((v) => v.videoId !== item.videoId);
        res.json({
          source: 'live',
          channelTitle: item.author,
          items: [item, ...rest],
        });
        return;
      }

      const resolved = await resolveChannelIdFromHandle(handleQuery);
      if (!resolved) {
        res.status(404).json({
          error: 'Could not find that YouTube channel handle or Shorts link.',
        });
        return;
      }
      targetChannelId = resolved;
      const preset = SHORTS_PRESETS.find((p) => p.channelId === resolved);
      targetLabel = preset
        ? preset.label
        : handleQuery.startsWith('@')
          ? handleQuery
          : `@${handleQuery}`;
      targetCategory = preset ? preset.id : 'custom';
    }

    const { items, channelName } = await fetchShortsForChannel(
      targetChannelId,
      targetCategory,
      targetLabel,
    );
    if (items.length > 0) {
      res.json({
        source: 'live',
        channelId: targetChannelId,
        channelTitle: channelName || targetLabel,
        items,
      });
      return;
    }

    if (targetChannelId === SHORTS_PRESETS[0].channelId) {
      res.json({
        source: 'fallback',
        channelId: targetChannelId,
        channelTitle: 'Marvel Entertainment',
        items: FALLBACK_MARVEL_SHORTS,
      });
      return;
    }

    res.status(404).json({ error: 'No Shorts were found for that channel yet.' });
  });

  app.get('/api/shorts/account', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authHeader = req.headers.authorization || '';
    const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const accessToken = tokenMatch ? tokenMatch[1].trim() : '';
    if (!accessToken) {
      res.status(401).json({ error: 'Sign in with Google to load your personal YouTube feed.' });
      return;
    }
    if (!isValidBearerTokenFormat(accessToken)) {
      res.status(400).json({ error: 'Malformed authorization token.' });
      return;
    }

    const ytHeaders = { Authorization: `Bearer ${accessToken}` };

    try {
      const [meRes, subsRes, likesRes] = await Promise.all([
        fetchWithTimeout('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', 6000, ytHeaders),
        fetchWithTimeout('https://www.googleapis.com/youtube/v3/subscriptions?part=snippet&mine=true&maxResults=50&order=relevance', 6500, ytHeaders),
        fetchWithTimeout('https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&myRating=like&maxResults=40', 6500, ytHeaders),
      ]);

      if (meRes.status === 401 || subsRes.status === 401 || likesRes.status === 401) {
        res.status(401).json({ error: 'Your Google YouTube session expired. Please sign in again.' });
        return;
      }

      if (!subsRes.ok && !likesRes.ok) {
        const errPayload = await subsRes.text().catch(() => '');
        const apiDisabled = errPayload.includes('accessNotConfigured') || subsRes.status === 403;
        res.status(subsRes.status === 403 ? 403 : 502).json({
          error: apiDisabled
            ? 'Enable the YouTube Data API v3 in your Google Cloud project to load your personal feed.'
            : 'Could not read your YouTube feed right now.',
        });
        return;
      }

      let accountTitle = 'Your YouTube';
      if (meRes.ok) {
        const meJson = (await meRes.json()) as {
          items?: { snippet?: { title?: string } }[];
        };
        const title = meJson.items?.[0]?.snippet?.title?.trim();
        if (title) accountTitle = title;
      }

      const channelMeta = new Map<string, string>();

      if (subsRes.ok) {
        const subsJson = (await subsRes.json()) as {
          items?: {
            snippet?: {
              title?: string;
              resourceId?: { channelId?: string };
            };
          }[];
        };
        for (const sub of subsJson.items ?? []) {
          const cid = sub.snippet?.resourceId?.channelId?.trim() ?? '';
          if (isValidChannelId(cid) && !channelMeta.has(cid)) {
            channelMeta.set(cid, sub.snippet?.title?.trim() || 'Subscribed');
          }
        }
      }

      const likedShorts: ShortVideo[] = [];
      if (likesRes.ok) {
        const likesJson = (await likesRes.json()) as {
          items?: {
            id?: string;
            snippet?: {
              title?: string;
              channelTitle?: string;
              channelId?: string;
              publishedAt?: string;
              description?: string;
            };
            contentDetails?: { duration?: string };
          }[];
        };
        for (const vid of likesJson.items ?? []) {
          const vidId = vid.id?.trim() ?? '';
          const title = vid.snippet?.title?.trim() ?? '';
          const channelTitle = vid.snippet?.channelTitle?.trim() || 'YouTube';
          const cid = vid.snippet?.channelId?.trim() ?? '';
          const durationSec = vid.contentDetails?.duration
            ? parseIsoDurationSeconds(vid.contentDetails.duration)
            : null;
          const looksLikeShort =
            (durationSec !== null && durationSec <= 185) ||
            /#shorts?\b/i.test(`${title} ${vid.snippet?.description ?? ''}`);

          if (isValidVideoId(vidId) && looksLikeShort) {
            likedShorts.push(
              makeShortVideo(
                vidId,
                title || 'Liked Short',
                channelTitle,
                vid.snippet?.publishedAt || '',
                'account',
                'Liked on YouTube',
              ),
            );
          }
          if (isValidChannelId(cid) && !channelMeta.has(cid)) {
            channelMeta.set(cid, channelTitle);
          }
        }
      }

      const targetChannels = Array.from(channelMeta.entries()).slice(0, 22);
      const perChannelLists: ShortVideo[][] = [];

      const SUB_BATCH = 11;
      for (let i = 0; i < targetChannels.length; i += SUB_BATCH) {
        const chunk = targetChannels.slice(i, i + SUB_BATCH);
        const settled = await Promise.allSettled(
          chunk.map(([cid, label]) => fetchShortsForChannel(cid, 'account', label)),
        );
        for (const result of settled) {
          if (result.status === 'fulfilled' && result.value.items.length > 0) {
            perChannelLists.push(result.value.items);
          }
        }
      }

      // Interleave subscribed channels round-robin so every creator appears quickly
      const seen = new Set<string>();
      const accountItems: ShortVideo[] = [];

      for (const liked of likedShorts) {
        if (!seen.has(liked.videoId)) {
          seen.add(liked.videoId);
          accountItems.push(liked);
        }
      }

      let added = true;
      let cursor = 0;
      while (added) {
        added = false;
        for (const list of perChannelLists) {
          if (cursor < list.length) {
            const item = list[cursor];
            if (!seen.has(item.videoId)) {
              seen.add(item.videoId);
              accountItems.push(item);
            }
            added = true;
          }
        }
        cursor++;
      }

      res.json({
        source: 'youtube-account',
        accountTitle,
        subscriptionsCount: targetChannels.length,
        likedShortsCount: likedShorts.length,
        items: accountItems,
      });
    } catch {
      res.status(502).json({ error: 'Failed to reach YouTube to load your account feed.' });
    }
  });

  app.get('/api/music/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q || q.length > 140) {
      res.status(400).json({ error: 'Enter a song, artist, or playlist name to search.' });
      return;
    }
    try {
      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${q} music`)}`;
      const response = await fetchWithTimeout(searchUrl, 6500);
      if (!response.ok) {
        res.status(502).json({ error: 'YouTube Music search is temporarily unavailable.' });
        return;
      }
      const html = await response.text();
      const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
      if (!match) {
        res.json({ items: [] });
        return;
      }
      const data = JSON.parse(match[1]) as Record<string, any>;
      const sections =
        data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
      const results: Array<{
        id: string;
        provider: 'ytmusic';
        title: string;
        subtitle: string;
        embedUrl: string;
        shareUrl: string;
        thumbnailUrl: string;
        accent: string;
      }> = [];
      const seen = new Set<string>();
      for (const sec of sections) {
        const items = sec?.itemSectionRenderer?.contents || [];
        for (const entry of items) {
          const vr = entry?.videoRenderer;
          const videoId = typeof vr?.videoId === 'string' ? vr.videoId : '';
          if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || seen.has(videoId)) continue;
          seen.add(videoId);
          const title =
            vr?.title?.runs?.map((r: { text?: string }) => r.text || '').join('').trim() || 'Music Track';
          const channel =
            vr?.ownerText?.runs?.[0]?.text ||
            vr?.longBylineText?.runs?.[0]?.text ||
            'YouTube Music';
          const lengthText = vr?.lengthText?.simpleText ? ` · ${vr.lengthText.simpleText}` : '';
          results.push({
            id: `yt:video:${videoId}`,
            provider: 'ytmusic',
            title: title.slice(0, 120),
            subtitle: `${channel}${lengthText}`.slice(0, 120),
            embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`,
            shareUrl: `https://music.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
            thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
            accent: '#ff4e45',
          });
          if (results.length >= 12) break;
        }
        if (results.length >= 12) break;
      }
      res.json({ items: results });
    } catch {
      res.status(502).json({ error: 'Could not search YouTube Music right now.' });
    }
  });

  app.get('/api/music/resolve', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 350) {
      res.status(400).json({ error: 'Provide a valid Spotify or YouTube Music link.' });
      return;
    }
    try {
      const parsed = new URL(rawUrl);
      const host = parsed.hostname.toLowerCase();
      if (parsed.protocol !== 'https:') {
        res.status(400).json({ error: 'Only https links are supported.' });
        return;
      }
      if (host === 'open.spotify.com') {
        const oembed = await fetchWithTimeout(
          `https://open.spotify.com/oembed?url=${encodeURIComponent(parsed.toString())}`,
          5500,
        );
        if (!oembed.ok) {
          res.json({ title: null, thumbnailUrl: null });
          return;
        }
        const meta = (await oembed.json()) as { title?: string; thumbnail_url?: string };
        res.json({
          title: typeof meta.title === 'string' ? meta.title.slice(0, 120) : null,
          thumbnailUrl:
            typeof meta.thumbnail_url === 'string' && meta.thumbnail_url.startsWith('https://')
              ? meta.thumbnail_url
              : null,
        });
        return;
      }
      if (
        host === 'youtube.com' ||
        host === 'www.youtube.com' ||
        host === 'music.youtube.com' ||
        host === 'youtu.be'
      ) {
        const oembed = await fetchWithTimeout(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.toString())}&format=json`,
          5500,
        );
        if (!oembed.ok) {
          res.json({ title: null, thumbnailUrl: null });
          return;
        }
        const meta = (await oembed.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        res.json({
          title: typeof meta.title === 'string' ? meta.title.slice(0, 120) : null,
          subtitle: typeof meta.author_name === 'string' ? meta.author_name.slice(0, 100) : null,
          thumbnailUrl:
            typeof meta.thumbnail_url === 'string' && meta.thumbnail_url.startsWith('https://')
              ? meta.thumbnail_url
              : null,
        });
        return;
      }
      res.status(400).json({ error: 'Only Spotify and YouTube Music links are supported.' });
    } catch {
      res.status(400).json({ error: 'Invalid link format.' });
    }
  });

  const chatbotRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const checkChatbotRateLimit = (key: string): boolean => {
    const now = Date.now();
    const bucket = chatbotRateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      chatbotRateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (bucket.count >= 30) return false;
    bucket.count += 1;
    return true;
  };

  let sharedGeminiClient: GoogleGenAI | null = null;
  let sharedGeminiKey = '';
  const getGeminiClient = (): GoogleGenAI | null => {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) return null;
    if (!sharedGeminiClient || sharedGeminiKey !== apiKey) {
      sharedGeminiKey = apiKey;
      sharedGeminiClient = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
    }
    return sharedGeminiClient;
  };

  const formatGeminiError = (err: unknown): { status: number; message: string } => {
    const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
    const lower = raw.toLowerCase();
    if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
      return {
        status: 403,
        message: 'Check your Gemini API key in Settings > Secrets and try again.',
      };
    }
    if (lower.includes('resource_exhausted') || lower.includes('429')) {
      return {
        status: 429,
        message: 'Rate limit reached right now. Please wait a moment and try again.',
      };
    }
    if (lower.includes('not_found') || lower.includes('404')) {
      return {
        status: 502,
        message: 'The AI model is temporarily unavailable. Please try again shortly.',
      };
    }
    return {
      status: 502,
      message: 'Could not reach the chatbot service right now. Please try again.',
    };
  };

  app.post('/api/chatbots/chat', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rateKey = req.ip || 'local';
    if (!checkChatbotRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many bot messages. Wait a moment and try again.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chatbot AI is not configured yet. Check GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const botId = typeof req.body?.botId === 'string' ? req.body.botId.trim().toLowerCase() : '';
    const styleRaw = typeof req.body?.style === 'string' ? req.body.style.trim().toLowerCase() : 'balanced';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const wantStream = Boolean(req.body?.stream);
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!ALLOWED_BOT_IDS.has(botId as ServerChatbotId)) {
      res.status(400).json({ error: 'Choose one of the available chatbots: Doom, Sage, or Nova.' });
      return;
    }
    const style: ServerReplyStyle = ALLOWED_REPLY_STYLES.has(styleRaw as ServerReplyStyle)
      ? (styleRaw as ServerReplyStyle)
      : 'balanced';

    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Enter a message between 1 and 2000 characters.' });
      return;
    }

    const safeHistoryTurns: Array<{
      type: 'user_input' | 'model_output';
      content: Array<{ type: 'text'; text: string }>;
    }> = [];
    for (const turn of rawHistory.slice(-16)) {
      if (!turn || typeof turn !== 'object') continue;
      const role = (turn as { role?: unknown }).role;
      const text = (turn as { text?: unknown }).text;
      if (typeof text !== 'string') continue;
      const clean = text.trim().slice(0, 2500);
      if (!clean) continue;
      if (role === 'user') {
        safeHistoryTurns.push({ type: 'user_input', content: [{ type: 'text', text: clean }] });
      } else if (role === 'model') {
        safeHistoryTurns.push({ type: 'model_output', content: [{ type: 'text', text: clean }] });
      }
    }

    const systemInstruction = buildChatbotSystemInstruction(botId as ServerChatbotId, style);
    const inputPayload =
      safeHistoryTurns.length > 0
        ? [
            ...safeHistoryTurns,
            { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] },
          ]
        : message;

    if (wantStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const writeEvent = (payload: Record<string, unknown>) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        }
      };

      try {
        const stream = await ai.interactions.create({
          model: 'gemini-helium',
          input: inputPayload,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          stream: true,
          store: false,
        });

        for await (const event of stream) {
          if (res.writableEnded) break;
          if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
            writeEvent({ type: 'delta', text: event.delta.text });
          }
        }
        writeEvent({ type: 'done' });
      } catch (err) {
        const info = formatGeminiError(err);
        writeEvent({ type: 'error', error: info.message });
      } finally {
        if (!res.writableEnded) res.end();
      }
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputPayload,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      const reply = (interaction.output_text || '').trim();
      if (!reply) {
        res.status(502).json({ error: 'The chatbot returned an empty reply. Please try again.' });
        return;
      }
      res.json({ botId, reply });
    } catch (err) {
      const info = formatGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.get('/api/games/community', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const viewerId = liveDbStore.getUserIdByToken(token);
    res.json({ games: gamesStore.list(viewerId) });
  });

  app.post('/api/games/community', express.json({ limit: '128kb' }), (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in to publish a game to the arcade.' });
      return;
    }
    const result = gamesStore.create({
      title: req.body?.title,
      description: req.body?.description,
      category: req.body?.category,
      accent: req.body?.accent,
      code: req.body?.code,
      creatorId: profile.id,
      creatorName: profile.display_name?.trim() || profile.username,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ game: result.game });
  });

  app.post('/api/games/community/:id/play', (req, res) => {
    const id = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const result = gamesStore.incrementPlay(id);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ plays: result.plays });
  });

  app.post('/api/games/community/:id/like', (req, res) => {
    const token = getBearerToken(req);
    const uid = liveDbStore.getUserIdByToken(token);
    if (!uid) {
      res.status(401).json({ error: 'Sign in to like community games.' });
      return;
    }
    const id = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const result = gamesStore.toggleLike(id, uid);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ likeCount: result.likeCount, likedByMe: result.likedByMe });
  });

  app.delete('/api/games/community/:id', (req, res) => {
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in to delete a game.' });
      return;
    }
    const id = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const isOwner = Boolean(profile.is_permanent_owner) || profile.username.toLowerCase() === 'owner';
    const result = gamesStore.remove(id, profile.id, isOwner);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  const gameAiRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const checkGameAiRateLimit = (key: string): boolean => {
    const now = Date.now();
    const bucket = gameAiRateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      gameAiRateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (bucket.count >= 12) return false;
    bucket.count += 1;
    return true;
  };

  app.post('/api/games/ai-generate', express.json({ limit: '128kb' }), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rateKey = req.ip || 'local';
    if (!checkGameAiRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many AI game builds. Please wait a minute and try again.' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI Game Builder is not configured yet. Check GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const mode = req.body?.mode === 'modify' ? 'modify' : 'create';
    const currentCode =
      typeof req.body?.currentCode === 'string'
        ? req.body.currentCode.slice(0, MAX_GAME_CODE_LENGTH)
        : '';

    if (!prompt || prompt.length > 1000) {
      res.status(400).json({ error: 'Describe your game in 1 to 1000 characters.' });
      return;
    }

    const systemInstruction = [
      'You are an expert HTML5 mini-game developer inside a dark neon arcade app called The Change.',
      'Return a COMPLETE, immediately playable, single-file HTML document in the "code" field.',
      'Hard rules for the generated game code:',
      '- Zero external URLs, zero CDNs, zero external images or fonts — pure inline HTML, CSS, and vanilla JS.',
      '- Fits cleanly inside a responsive iframe viewport (100vw x 100vh, overflow: hidden, box-sizing: border-box).',
      '- Dark obsidian/emerald/purple neon arcade styling (#07130d background, crisp high-contrast shapes & text).',
      '- Supports BOTH keyboard (Arrow/WASD/Space) and mouse/touch controls where relevant.',
      '- Includes visible live Score display, a crisp Start or instant-play state, Game Over overlay, and a working Restart button.',
      '- Never call alert(), confirm(), prompt(), window.open(), fetch(), localStorage, or access window.parent/top.',
      '- Keep the JS bug-free, smooth at 60fps with requestAnimationFrame, and genuinely fun to play!',
    ].join('\n');

    const userInput =
      mode === 'modify' && currentCode.trim().length > 20
        ? `Modify this existing HTML5 game according to the user's request.\nUser request: ${prompt}\n\nExisting code:\n${currentCode}`
        : `Build a brand-new playable single-file HTML5 game from this idea:\n${prompt}`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: userInput,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short catchy game title (2-4 words).' },
              description: { type: 'string', description: 'One concise sentence explaining controls and goal.' },
              category: {
                type: 'string',
                description: 'One of: Action, Arcade, Puzzle, Reflex, Classic, Chill',
              },
              code: { type: 'string', description: 'Complete self-contained HTML5 game starting with <!doctype html>.' },
            },
            required: ['title', 'description', 'category', 'code'],
          },
        },
      });

      const raw = (interaction.output_text || '').trim();
      if (!raw) {
        res.status(502).json({ error: 'The AI Game Builder returned an empty response. Try again.' });
        return;
      }
      const parsed = JSON.parse(raw) as {
        title?: string;
        description?: string;
        category?: string;
        code?: string;
      };
      let cleanCode = typeof parsed.code === 'string' ? parsed.code.trim() : '';
      cleanCode = cleanCode.replace(/^```(?:html)?\s*/i, '').replace(/\s*```$/i, '').trim();
      if (!cleanCode || cleanCode.length < 40) {
        res.status(502).json({ error: 'Could not generate valid game code. Try describing it differently.' });
        return;
      }
      const catCandidate = typeof parsed.category === 'string' ? parsed.category.trim() : 'Arcade';
      const category = ALLOWED_GAME_CATEGORIES.has(catCandidate as never) ? catCandidate : 'Arcade';

      res.json({
        title: (parsed.title || 'AI Arcade Game').trim().slice(0, 60),
        description: (parsed.description || prompt).trim().slice(0, 220),
        category,
        code: cleanCode.slice(0, MAX_GAME_CODE_LENGTH),
      });
    } catch (err) {
      const info = formatGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // ===== DOOMSDAY CHRISTMAS NEW YEAR — HOLIDAY HUB API =====
  app.get('/api/holiday/state', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const uid = liveDbStore.getUserIdByToken(token);
    res.json({
      wishes: holidayStore.listWishes(uid),
      dailyGift: uid
        ? holidayStore.getDailyGiftStatus(uid)
        : { claimedToday: false, lastClaimDate: null, rewardAmount: 15, todayKey: '' },
    });
  });

  app.post('/api/holiday/wishes', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in to post on the Wish Wall.' });
      return;
    }
    const result = holidayStore.createWish({
      userId: profile.id,
      authorName: profile.display_name?.trim() || profile.username,
      category: typeof req.body?.category === 'string' ? req.body.category : 'christmas',
      text: typeof req.body?.text === 'string' ? req.body.text : '',
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ wish: result.wish });
  });

  app.post('/api/holiday/wishes/:id/like', (req, res) => {
    const token = getBearerToken(req);
    const uid = liveDbStore.getUserIdByToken(token);
    if (!uid) {
      res.status(401).json({ error: 'Sign in to cheer a wish.' });
      return;
    }
    const id = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const result = holidayStore.toggleLike(id, uid);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ likeCount: result.likeCount, likedByMe: result.likedByMe });
  });

  app.delete('/api/holiday/wishes/:id', (req, res) => {
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    const id = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const isOwner = Boolean(profile.is_permanent_owner) || profile.username.toLowerCase() === 'owner';
    const result = holidayStore.deleteWish(id, profile.id, isOwner);
    if (!result.ok) {
      res.status(403).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/holiday/gift/claim', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in to claim your daily Holiday Gift.' });
      return;
    }
    const claim = holidayStore.claimDailyGift(profile.id);
    if (!claim.ok) {
      res.status(409).json({ error: claim.error, claimedToday: true });
      return;
    }
    const nextDopes = liveDbStore.creditDopes(profile.id, claim.amount);
    res.json({
      ok: true,
      amount: claim.amount,
      dopes: nextDopes ?? (profile.dopes ?? 0) + claim.amount,
      claimedToday: true,
    });
  });

  // ===== PHONENO & EXTERNAL BRIDGE (WHATSAPP / DISCORD / REPLIT) =====
  const bridgeRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const checkBridgeRateLimit = (key: string, maxPerMin = 60): boolean => {
    const now = Date.now();
    const bucket = bridgeRateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bridgeRateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (bucket.count >= maxPerMin) return false;
    bucket.count += 1;
    return true;
  };

  const hasTwilioConfig = () =>
    Boolean(
      (process.env.TWILIO_ACCOUNT_SID || '').trim() &&
        (process.env.TWILIO_AUTH_TOKEN || '').trim() &&
        (process.env.TWILIO_FROM_NUMBER || '').trim(),
    );

  const sendTwilioSms = async (to: string, body: string): Promise<{ ok: boolean; error?: string }> => {
    const sid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
    const auth = (process.env.TWILIO_AUTH_TOKEN || '').trim();
    const from = (process.env.TWILIO_FROM_NUMBER || '').trim();
    if (!sid || !auth || !from) {
      return { ok: false, error: 'Twilio SMS is not configured.' };
    }
    try {
      const form = new URLSearchParams({ To: to, From: from, Body: body });
      const encoded = Buffer.from(`${sid}:${auth}`, 'utf8').toString('base64');
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${encoded}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      if (!r.ok) {
        return { ok: false, error: `SMS provider rejected request (${r.status}).` };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not reach SMS provider right now.' };
    }
  };

  const extractBridgeSecret = (req: express.Request): string => {
    const h = req.headers['x-bridge-secret'];
    if (typeof h === 'string' && h.trim()) return h.trim();
    const q = req.query.token;
    if (typeof q === 'string' && q.trim()) return q.trim();
    const auth = getBearerToken(req);
    if (auth && !auth.startsWith('live-')) return auth;
    return '';
  };

  const ALLOWED_BRIDGE_PLATFORMS = new Set<BridgePlatform>(['whatsapp', 'discord', 'replit']);

  app.get('/api/bridge/state', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in to manage your linked phone and apps.' });
      return;
    }
    const baseUrl = getPublicAppBaseUrl(req);
    res.json({
      ...bridgeStore.toPublicState(profile.id, baseUrl),
      capabilities: {
        twilioSmsConfigured: hasTwilioConfig(),
        whatsappCloudVerifyConfigured: Boolean((process.env.WHATSAPP_VERIFY_TOKEN || '').trim()),
        whatsappSignatureConfigured: Boolean((process.env.WHATSAPP_APP_SECRET || '').trim()),
        discordOAuthConfigured: Boolean(
          (process.env.DISCORD_CLIENT_ID || '').trim() &&
            (process.env.DISCORD_CLIENT_SECRET || '').trim(),
        ),
      },
    });
  });

  app.post('/api/bridge/phone', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    if (!checkBridgeRateLimit(`phone:${profile.id}`, 8)) {
      res.status(429).json({ error: 'Too many phone update requests. Please wait a minute.' });
      return;
    }
    const rawPhone = typeof req.body?.phoneNumber === 'string' ? req.body.phoneNumber : '';
    const sendVerification = Boolean(req.body?.sendVerification);
    const smsReady = hasTwilioConfig();
    const result = bridgeStore.setPhoneNumber(profile.id, rawPhone, sendVerification && smsReady);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    let smsStatus: 'sent' | 'not_configured' | 'failed' | 'skipped' = 'skipped';
    let smsMessage = '';
    if (sendVerification && result.phoneNumber) {
      if (!smsReady) {
        smsStatus = 'not_configured';
        smsMessage =
          'Phone number saved. To send live SMS verification codes, add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER in Settings > Secrets.';
      } else if (result.otpCode) {
        const sent = await sendTwilioSms(
          result.phoneNumber,
          `The Change verification code: ${result.otpCode}. Expires in 10 minutes.`,
        );
        if (sent.ok) {
          smsStatus = 'sent';
          smsMessage = `Verification code sent via SMS to ${result.phoneNumber}.`;
        } else {
          smsStatus = 'failed';
          smsMessage = sent.error || 'Could not send SMS verification code.';
        }
      }
    }

    res.json({
      ok: true,
      phoneNumber: result.phoneNumber,
      smsStatus,
      smsMessage,
      state: bridgeStore.toPublicState(profile.id, getPublicAppBaseUrl(req)),
    });
  });

  app.post('/api/bridge/phone/verify', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const result = bridgeStore.verifyPhoneOtp(profile.id, code);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      ok: true,
      phoneNumber: result.phoneNumber,
      state: bridgeStore.toPublicState(profile.id, getPublicAppBaseUrl(req)),
    });
  });

  app.post('/api/bridge/platforms', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    const platformRaw = typeof req.body?.platform === 'string' ? req.body.platform.trim().toLowerCase() : '';
    if (!ALLOWED_BRIDGE_PLATFORMS.has(platformRaw as BridgePlatform)) {
      res.status(400).json({ error: 'Choose WhatsApp, Discord, or Replit.' });
      return;
    }
    const updated = bridgeStore.updatePlatform(profile.id, platformRaw as BridgePlatform, {
      enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
      handle: typeof req.body?.handle === 'string' ? req.body.handle : undefined,
      label: typeof req.body?.label === 'string' ? req.body.label : undefined,
    });
    res.json({ ok: true, platform: platformRaw, config: updated });
  });

  app.post('/api/bridge/rotate-secret', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    const rotated = bridgeStore.rotateSecret(profile.id);
    res.json({ ok: true, bridgeId: rotated.bridgeId, secret: rotated.secret });
  });

  app.post('/api/bridge/messages/test', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    const platformRaw = typeof req.body?.platform === 'string' ? req.body.platform.trim().toLowerCase() : 'whatsapp';
    const platform: BridgePlatform = ALLOWED_BRIDGE_PLATFORMS.has(platformRaw as BridgePlatform)
      ? (platformRaw as BridgePlatform)
      : 'whatsapp';
    const labelMap: Record<BridgePlatform, string> = {
      whatsapp: 'WhatsApp Bridge Check',
      discord: 'Discord Bridge Check',
      replit: 'Replit Bridge Check',
    };
    const text =
      typeof req.body?.text === 'string' && req.body.text.trim()
        ? req.body.text.trim().slice(0, 400)
        : `Connection check from ${platform.toUpperCase()} — messages sent to your webhook URL will appear right here live.`;
    const saved = bridgeStore.appendMessage({
      userId: profile.id,
      platform,
      sender: labelMap[platform],
      channel: 'Self Test',
      text,
      isTest: true,
    });
    pushBridgeMessageToUser(profile.id, saved);
    res.status(201).json({ ok: true, message: saved });
  });

  app.post('/api/bridge/messages/:id/read', (req, res) => {
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    const id = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const updated = bridgeStore.markRead(profile.id, id === 'all' ? 'all' : id);
    res.json({ ok: true, updated });
  });

  app.delete('/api/bridge/messages/:id', (req, res) => {
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    const id = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const deleted = bridgeStore.deleteMessage(profile.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/bridge/messages/clear', (req, res) => {
    const token = getBearerToken(req);
    const profile = liveDbStore.getProfileByToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    const platformRaw = typeof req.body?.platform === 'string' ? req.body.platform.trim().toLowerCase() : '';
    const platform = ALLOWED_BRIDGE_PLATFORMS.has(platformRaw as BridgePlatform)
      ? (platformRaw as BridgePlatform)
      : undefined;
    const removed = bridgeStore.clearMessages(profile.id, platform);
    res.json({ ok: true, removed });
  });

  // Public Webhook Receivers (authenticated by per-user secret token or Meta verify token)
  app.get('/api/bridge/webhook/whatsapp/:bridgeId', (req, res) => {
    const bridgeId = typeof req.params['bridgeId'] === 'string' ? req.params['bridgeId'] : '';
    const record = bridgeStore.findByBridgeId(bridgeId);
    if (!record) {
      res.status(404).send('Unknown bridge');
      return;
    }
    const mode = typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : '';
    const verifyToken = typeof req.query['hub.verify_token'] === 'string' ? req.query['hub.verify_token'] : '';
    const challenge = typeof req.query['hub.challenge'] === 'string' ? req.query['hub.challenge'] : '';
    const envVerify = (process.env.WHATSAPP_VERIFY_TOKEN || '').trim();
    const ok =
      mode === 'subscribe' &&
      Boolean(challenge) &&
      ((envVerify && verifyTimingSafeString(verifyToken, envVerify)) ||
        bridgeStore.verifyBridgeSecret(record, verifyToken));
    if (!ok) {
      res.status(403).send('Verification failed');
      return;
    }
    res.status(200).type('text/plain').send(challenge);
  });

  app.post('/api/bridge/webhook/whatsapp/:bridgeId', (req, res) => {
    if (!checkBridgeRateLimit(`wh:${req.ip || 'local'}`, 60)) {
      res.status(429).json({ error: 'Rate limit exceeded' });
      return;
    }
    const bridgeId = typeof req.params['bridgeId'] === 'string' ? req.params['bridgeId'] : '';
    const record = bridgeStore.findByBridgeId(bridgeId);
    if (!record) {
      res.status(404).json({ error: 'Unknown bridge' });
      return;
    }
    const secret = extractBridgeSecret(req);
    const appSecret = (process.env.WHATSAPP_APP_SECRET || '').trim();
    const sigHeader = typeof req.headers['x-hub-signature-256'] === 'string' ? req.headers['x-hub-signature-256'] : '';
    let authorized = bridgeStore.verifyBridgeSecret(record, secret);
    if (!authorized && appSecret && sigHeader.startsWith('sha256=')) {
      const expected = `sha256=${crypto
        .createHmac('sha256', appSecret)
        .update(JSON.stringify(req.body ?? {}), 'utf8')
        .digest('hex')}`;
      authorized = verifyTimingSafeString(sigHeader, expected);
    }
    if (!authorized) {
      res.status(401).json({ error: 'Invalid webhook secret or signature.' });
      return;
    }

    const delivered: BridgeMessageRecord[] = [];
    // Parse Meta WhatsApp Cloud API format
    const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const ch of changes) {
        const val = ch?.value;
        const contacts = Array.isArray(val?.contacts) ? val.contacts : [];
        const msgs = Array.isArray(val?.messages) ? val.messages : [];
        for (const m of msgs) {
          const from = typeof m?.from === 'string' ? m.from : '';
          const contact = contacts.find((c: { wa_id?: string }) => c?.wa_id === from);
          const name = contact?.profile?.name || from || 'WhatsApp Contact';
          const text =
            m?.text?.body ||
            m?.button?.text ||
            m?.interactive?.button_reply?.title ||
            (typeof m?.type === 'string' ? `[${m.type} message]` : '');
          if (text) {
            const saved = bridgeStore.appendMessage({
              userId: record.userId,
              platform: 'whatsapp',
              sender: String(name),
              senderHandle: from ? `+${from.replace(/^\+/, '')}` : null,
              channel: 'WhatsApp',
              text: String(text),
              externalId: typeof m?.id === 'string' ? m.id : null,
            });
            delivered.push(saved);
            pushBridgeMessageToUser(record.userId, saved);
          }
        }
      }
    }

    // Also accept simplified webhook JSON { sender, text, channel }
    if (delivered.length === 0) {
      const rawText = req.body?.text || req.body?.message || req.body?.body;
      if (typeof rawText === 'string' && rawText.trim()) {
        const saved = bridgeStore.appendMessage({
          userId: record.userId,
          platform: 'whatsapp',
          sender: typeof req.body?.sender === 'string' ? req.body.sender : 'WhatsApp Contact',
          senderHandle: typeof req.body?.from === 'string' ? req.body.from : null,
          channel: typeof req.body?.channel === 'string' ? req.body.channel : 'WhatsApp',
          text: rawText,
          externalId: typeof req.body?.id === 'string' ? req.body.id : null,
        });
        delivered.push(saved);
        pushBridgeMessageToUser(record.userId, saved);
      }
    }

    res.json({ ok: true, received: delivered.length });
  });

  app.post('/api/bridge/webhook/:platform/:bridgeId', (req, res) => {
    const platformRaw = typeof req.params['platform'] === 'string' ? req.params['platform'].toLowerCase() : '';
    if (platformRaw !== 'discord' && platformRaw !== 'replit') {
      res.status(404).json({ error: 'Unknown bridge platform' });
      return;
    }
    if (!checkBridgeRateLimit(`wh:${req.ip || 'local'}`, 60)) {
      res.status(429).json({ error: 'Rate limit exceeded' });
      return;
    }
    const bridgeId = typeof req.params['bridgeId'] === 'string' ? req.params['bridgeId'] : '';
    const record = bridgeStore.findByBridgeId(bridgeId);
    if (!record) {
      res.status(404).json({ error: 'Unknown bridge' });
      return;
    }
    const secret = extractBridgeSecret(req);
    if (!bridgeStore.verifyBridgeSecret(record, secret)) {
      res.status(401).json({ error: 'Invalid X-Bridge-Secret or token.' });
      return;
    }

    const body = req.body || {};
    const sender =
      typeof body.sender === 'string'
        ? body.sender
        : typeof body.author === 'string'
          ? body.author
          : typeof body.author?.username === 'string'
            ? body.author.username
            : typeof body.username === 'string'
              ? body.username
              : platformRaw === 'discord'
                ? 'Discord User'
                : 'Replit';
    const channel =
      typeof body.channel === 'string'
        ? body.channel
        : typeof body.repl === 'string'
          ? body.repl
          : typeof body.guild === 'string'
            ? body.guild
            : platformRaw === 'discord'
              ? 'Discord'
              : 'Replit';
    const titlePrefix = typeof body.title === 'string' && body.title.trim() ? `${body.title.trim()}: ` : '';
    const rawContent = body.text || body.content || body.message || body.body || '';
    const text = `${titlePrefix}${typeof rawContent === 'string' ? rawContent : ''}`.trim();
    if (!text) {
      res.status(400).json({ error: 'Message text/content is required.' });
      return;
    }

    const saved = bridgeStore.appendMessage({
      userId: record.userId,
      platform: platformRaw,
      sender,
      senderHandle: typeof body.handle === 'string' ? body.handle : null,
      channel,
      text,
      externalId: typeof body.id === 'string' ? body.id : null,
    });
    pushBridgeMessageToUser(record.userId, saved);
    res.status(201).json({ ok: true, id: saved.id });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const server = http.createServer(app);

  if (!IS_PROD) {
    const viteReady = (async () => {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          // Share the app's HTTP server so HMR works through the single exposed port
          // instead of Vite's default standalone port (24678), which proxies can't reach.
          hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
        },
        appType: 'spa',
      });
      return vite.middlewares;
    })();

    viteReady.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use((req, res, next) => {
      viteReady
        .then((middlewares) => middlewares(req, res, next))
        .catch(next);
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
    setTimeout(() => {
      void fetchMixedShortsPool();
    }, 5000);
  });

  // Real-time WebSocket hub for live cross-device sync (database changes, ephemeral broadcasts, presence)
  interface LiveWsClient {
    ws: WebSocket;
    userId: string | null;
    isAlive: boolean;
  }

  const wsClients = new Set<LiveWsClient>();
  // channelName -> Map<WebSocket, { presenceKey: string; meta: Record<string, unknown> }>
  const wsPresence = new Map<string, Map<WebSocket, { presenceKey: string; meta: Record<string, unknown> }>>();

  const buildPresenceState = (channel: string): Record<string, Record<string, unknown>[]> => {
    const channelMap = wsPresence.get(channel);
    const state: Record<string, Record<string, unknown>[]> = {};
    if (!channelMap) return state;
    for (const entry of channelMap.values()) {
      if (!state[entry.presenceKey]) state[entry.presenceKey] = [];
      state[entry.presenceKey].push(entry.meta);
    }
    return state;
  };

  const broadcastPresenceSync = (channel: string) => {
    const payload = JSON.stringify({
      type: 'presence_sync',
      channel,
      state: buildPresenceState(channel),
    });
    for (const client of wsClients) {
      if (client.ws.readyState === WebSocket.OPEN && client.userId) {
        client.ws.send(payload);
      }
    }
  };

  // noServer + manual routing: attaching with `path` would reject every other upgrade
  // (including Vite HMR) with a 400.
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== '/ws/live') return;
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    const client: LiveWsClient = { ws, userId: null, isAlive: true };
    wsClients.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown> | null = null;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 64 * 1024) return;
        msg = JSON.parse(text) as Record<string, unknown>;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'auth') {
        const token = typeof msg.token === 'string' ? msg.token : null;
        client.userId = liveDbStore.getUserIdByToken(token);
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'auth_ok', userId: client.userId }));
        }
        return;
      }

      if (!client.userId) return;

      if (msg.type === 'broadcast') {
        const channel = typeof msg.channel === 'string' ? msg.channel.slice(0, 120) : '';
        const event = typeof msg.event === 'string' ? msg.event.slice(0, 80) : '';
        if (!channel || !event) return;
        const outbound = JSON.stringify({
          type: 'broadcast',
          channel,
          event,
          payload: msg.payload ?? {},
        });
        for (const other of wsClients) {
          if (other !== client && other.ws.readyState === WebSocket.OPEN && other.userId) {
            other.ws.send(outbound);
          }
        }
        return;
      }

      if (msg.type === 'presence_track') {
        const channel = typeof msg.channel === 'string' ? msg.channel.slice(0, 120) : '';
        const presenceKey =
          typeof msg.presenceKey === 'string' && msg.presenceKey.trim()
            ? msg.presenceKey.slice(0, 80)
            : client.userId;
        const meta =
          msg.meta && typeof msg.meta === 'object' && !Array.isArray(msg.meta)
            ? (msg.meta as Record<string, unknown>)
            : {};
        if (!channel) return;
        let chMap = wsPresence.get(channel);
        if (!chMap) {
          chMap = new Map();
          wsPresence.set(channel, chMap);
        }
        chMap.set(ws, { presenceKey, meta });
        broadcastPresenceSync(channel);
        return;
      }

      if (msg.type === 'presence_untrack') {
        const channel = typeof msg.channel === 'string' ? msg.channel.slice(0, 120) : '';
        if (!channel) return;
        const chMap = wsPresence.get(channel);
        if (chMap && chMap.delete(ws)) {
          if (chMap.size === 0) wsPresence.delete(channel);
          broadcastPresenceSync(channel);
        }
        return;
      }

      if (msg.type === 'presence_query') {
        const channel = typeof msg.channel === 'string' ? msg.channel.slice(0, 120) : '';
        if (!channel || ws.readyState !== WebSocket.OPEN) return;
        ws.send(
          JSON.stringify({
            type: 'presence_sync',
            channel,
            state: buildPresenceState(channel),
          }),
        );
      }
    });

    ws.on('close', () => {
      wsClients.delete(client);
      const changedChannels: string[] = [];
      for (const [chName, chMap] of wsPresence.entries()) {
        if (chMap.delete(ws)) {
          changedChannels.push(chName);
          if (chMap.size === 0) wsPresence.delete(chName);
        }
      }
      changedChannels.forEach(broadcastPresenceSync);
    });
  });

  liveDbStore.onPgChange((event) => {
    for (const client of wsClients) {
      if (client.ws.readyState !== WebSocket.OPEN || !client.userId) continue;
      const check = liveDbStore.canViewerReceivePgChange(client.userId, event);
      if (!check.allowed) continue;
      client.ws.send(
        JSON.stringify({
          type: 'pg_change',
          table: event.table,
          eventType: event.eventType,
          newRow: check.sanitizedNew,
          oldRow: check.sanitizedOld,
        }),
      );
    }
  });

  pushBridgeMessageToUser = (userId: string, msg: BridgeMessageRecord) => {
    const payload = JSON.stringify({ type: 'bridge_message', message: msg });
    for (const client of wsClients) {
      if (client.ws.readyState === WebSocket.OPEN && client.userId === userId) {
        client.ws.send(payload);
      }
    }
  };

  const heartbeatTimer = setInterval(() => {
    for (const client of wsClients) {
      if (!client.isAlive) {
        client.ws.terminate();
        wsClients.delete(client);
        continue;
      }
      client.isAlive = false;
      client.ws.ping();
    }
  }, 30_000);
  heartbeatTimer.unref?.();

  server.on('error', (err) => {
    console.error('Server listen error:', err);
    process.exit(1);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

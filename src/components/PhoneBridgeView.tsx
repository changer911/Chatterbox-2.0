import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Code2,
  Copy,
  Inbox,
  KeyRound,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { readDeviceSessionToken } from '@/lib/deviceSession';
import { supabase } from '@/lib/supabase';

export type BridgePlatform = 'whatsapp' | 'discord' | 'replit';

interface PlatformConfig {
  enabled: boolean;
  handle: string;
  label: string;
  lastReceivedAt: string | null;
}

export interface BridgeMessage {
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

interface BridgeCapabilities {
  twilioSmsConfigured: boolean;
  whatsappCloudVerifyConfigured: boolean;
  whatsappSignatureConfigured: boolean;
  discordOAuthConfigured: boolean;
}

interface BridgeState {
  bridgeId: string;
  hasSecret: boolean;
  initialSecret: string | null;
  phoneNumber: string | null;
  phoneVerified: boolean;
  hasPendingOtp: boolean;
  platforms: Record<BridgePlatform, PlatformConfig>;
  webhooks: Record<BridgePlatform, string>;
  unreadCount: number;
  messages: BridgeMessage[];
  updatedAt: string;
  capabilities?: BridgeCapabilities;
}

interface PhoneBridgeViewProps {
  activeRoomName: string | null;
  onShareTextToChat?: (text: string) => Promise<void>;
  onUnreadCountChange?: (count: number) => void;
  onBackToChat: () => void;
  embedded?: boolean;
}

const PLATFORM_META: Record<
  BridgePlatform,
  {
    name: string;
    accentText: string;
    accentBorder: string;
    handleLabel: string;
    handlePlaceholder: string;
    Icon: typeof MessageCircle;
  }
> = {
  whatsapp: {
    name: 'WhatsApp',
    accentText: 'text-emerald-300',
    accentBorder: 'border-emerald-400/30',
    handleLabel: 'WhatsApp number or label',
    handlePlaceholder: '+14155550199',
    Icon: MessageCircle,
  },
  discord: {
    name: 'Discord',
    accentText: 'text-indigo-300',
    accentBorder: 'border-indigo-400/30',
    handleLabel: 'Discord username or server',
    handlePlaceholder: '@username or Server Name',
    Icon: MessageCircle,
  },
  replit: {
    name: 'Replit',
    accentText: 'text-amber-300',
    accentBorder: 'border-amber-400/30',
    handleLabel: 'Replit handle or Repl name',
    handlePlaceholder: '@handle/my-repl',
    Icon: Code2,
  },
};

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

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function PhoneBridgeView({
  activeRoomName,
  onShareTextToChat,
  onUnreadCountChange,
  onBackToChat,
  embedded = false,
}: PhoneBridgeViewProps) {
  const [state, setState] = useState<BridgeState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const [handleDrafts, setHandleDrafts] = useState<Record<BridgePlatform, string>>({
    whatsapp: '',
    discord: '',
    replit: '',
  });
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [rotatingSecret, setRotatingSecret] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openGuide, setOpenGuide] = useState<BridgePlatform | null>(null);
  const [testingPlatform, setTestingPlatform] = useState<BridgePlatform | null>(null);
  const [inboxFilter, setInboxFilter] = useState<'all' | 'unread' | BridgePlatform>('all');

  const notify = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  const syncUnread = useCallback(
    (messages: BridgeMessage[]) => {
      const unread = messages.filter((m) => !m.read).length;
      onUnreadCountChange?.(unread);
    },
    [onUnreadCountChange],
  );

  const loadBridge = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/bridge/state', { headers });
      const data = (await res.json().catch(() => ({}))) as BridgeState & { error?: string };
      if (!res.ok) {
        setError(data?.error || 'Sign in to configure your phone number and linked apps.');
      } else {
        setState(data);
        setPhoneInput(data.phoneNumber || '');
        setHandleDrafts({
          whatsapp: data.platforms.whatsapp.handle || '',
          discord: data.platforms.discord.handle || '',
          replit: data.platforms.replit.handle || '',
        });
        if (data.initialSecret) {
          setRevealedSecret(data.initialSecret);
        }
        syncUnread(Array.isArray(data.messages) ? data.messages : []);
      }
    } catch {
      setError('Could not load Phone & Apps Bridge.');
    } finally {
      setLoading(false);
    }
  }, [syncUnread]);

  useEffect(() => {
    void loadBridge();
  }, [loadBridge]);

  // Listen for live incoming WhatsApp / Discord / Replit messages over WebSocket
  useEffect(() => {
    const onLiveMsg = (ev: Event) => {
      const detail = (ev as CustomEvent<BridgeMessage>).detail;
      if (!detail || !detail.id) return;
      setState((prev) => {
        if (!prev) return prev;
        if (prev.messages.some((m) => m.id === detail.id)) return prev;
        const nextMessages = [detail, ...prev.messages];
        syncUnread(nextMessages);
        return {
          ...prev,
          messages: nextMessages,
          unreadCount: nextMessages.filter((m) => !m.read).length,
          platforms: {
            ...prev.platforms,
            [detail.platform]: {
              ...prev.platforms[detail.platform],
              lastReceivedAt: detail.receivedAt,
            },
          },
        };
      });
    };
    window.addEventListener('live-bridge-message', onLiveMsg);
    return () => window.removeEventListener('live-bridge-message', onLiveMsg);
  }, [syncUnread]);

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleSavePhone = async (sendVerification: boolean) => {
    setSavingPhone(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/bridge/phone', {
        method: 'POST',
        headers,
        body: JSON.stringify({ phoneNumber: phoneInput.trim(), sendVerification }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Could not save phone number.');
      } else {
        if (data.state) {
          setState((prev) =>
            prev
              ? { ...data.state, capabilities: prev.capabilities }
              : (data.state as BridgeState),
          );
          setPhoneInput(data.state.phoneNumber || '');
        }
        if (data.smsMessage) {
          notify(data.smsMessage);
        } else {
          notify(data.phoneNumber ? `Phone number ${data.phoneNumber} saved.` : 'Phone number cleared.');
        }
      }
    } catch {
      setError('Network error saving phone number.');
    } finally {
      setSavingPhone(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!otpInput.trim()) return;
    setVerifyingOtp(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/bridge/phone/verify', {
        method: 'POST',
        headers,
        body: JSON.stringify({ code: otpInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Invalid verification code.');
      } else {
        if (data.state) {
          setState((prev) =>
            prev
              ? { ...data.state, capabilities: prev.capabilities }
              : (data.state as BridgeState),
          );
        }
        setOtpInput('');
        notify('Phone number verified.');
      }
    } catch {
      setError('Network error verifying code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleUpdatePlatform = async (
    platform: BridgePlatform,
    updates: { enabled?: boolean; handle?: string },
  ) => {
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/bridge/platforms', {
        method: 'POST',
        headers,
        body: JSON.stringify({ platform, ...updates }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || `Could not update ${PLATFORM_META[platform].name}.`);
      } else if (data.config) {
        setState((prev) =>
          prev
            ? {
                ...prev,
                platforms: { ...prev.platforms, [platform]: data.config as PlatformConfig },
              }
            : prev,
        );
        notify(`${PLATFORM_META[platform].name} settings updated.`);
      }
    } catch {
      setError('Network error updating platform.');
    }
  };

  const handleRotateSecret = async () => {
    setRotatingSecret(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/bridge/rotate-secret', { method: 'POST', headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Could not rotate webhook secret.');
      } else if (typeof data.secret === 'string') {
        setRevealedSecret(data.secret);
        notify('New webhook secret generated. Copy it now — it is stored hashed.');
      }
    } catch {
      setError('Network error rotating secret.');
    } finally {
      setRotatingSecret(false);
    }
  };

  const handleSendTest = async (platform: BridgePlatform) => {
    setTestingPlatform(platform);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/bridge/messages/test', {
        method: 'POST',
        headers,
        body: JSON.stringify({ platform }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Could not send self test.');
      } else {
        notify(`Self-test delivered to your unified inbox from ${PLATFORM_META[platform].name}.`);
      }
    } catch {
      setError('Network error running self test.');
    } finally {
      setTestingPlatform(null);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/bridge/messages/all/read', { method: 'POST', headers });
      if (res.ok) {
        setState((prev) => {
          if (!prev) return prev;
          const next = prev.messages.map((m) => ({ ...m, read: true }));
          syncUnread(next);
          return { ...prev, messages: next, unreadCount: 0 };
        });
      }
    } catch {
      // Ignore error
    }
  };

  const handleMarkOneRead = async (id: string) => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/bridge/messages/${encodeURIComponent(id)}/read`, {
        method: 'POST',
        headers,
      });
      if (res.ok) {
        setState((prev) => {
          if (!prev) return prev;
          const next = prev.messages.map((m) => (m.id === id ? { ...m, read: true } : m));
          syncUnread(next);
          return { ...prev, messages: next, unreadCount: next.filter((m) => !m.read).length };
        });
      }
    } catch {
      // Ignore error
    }
  };

  const handleDeleteMessage = async (id: string) => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/bridge/messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        setState((prev) => {
          if (!prev) return prev;
          const next = prev.messages.filter((m) => m.id !== id);
          syncUnread(next);
          return { ...prev, messages: next, unreadCount: next.filter((m) => !m.read).length };
        });
      }
    } catch {
      // Ignore error
    }
  };

  const handleClearMessages = async () => {
    try {
      const headers = await getAuthHeaders();
      const platform =
        inboxFilter === 'whatsapp' || inboxFilter === 'discord' || inboxFilter === 'replit'
          ? inboxFilter
          : undefined;
      const res = await fetch('/api/bridge/messages/clear', {
        method: 'POST',
        headers,
        body: JSON.stringify({ platform }),
      });
      if (res.ok) {
        setState((prev) => {
          if (!prev) return prev;
          const next = platform ? prev.messages.filter((m) => m.platform !== platform) : [];
          syncUnread(next);
          return { ...prev, messages: next, unreadCount: next.filter((m) => !m.read).length };
        });
      }
    } catch {
      // Ignore error
    }
  };

  const handleShareMessage = async (msg: BridgeMessage) => {
    if (!onShareTextToChat) return;
    try {
      await onShareTextToChat(
        `[${PLATFORM_META[msg.platform].name}${msg.channel ? ` · ${msg.channel}` : ''}] ${msg.sender}: ${msg.text}`,
      );
      notify(activeRoomName ? `Forwarded to ${activeRoomName}.` : 'Forwarded to chat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not forward message.');
    }
  };

  const getSnippet = (platform: BridgePlatform): string => {
    const url = state?.webhooks[platform] || '';
    const secretVal = revealedSecret || 'YOUR_BRIDGE_SECRET';
    if (platform === 'whatsapp') {
      return `# Meta Cloud API Callback URL:\n${url}\n# Header or ?token= for custom forwarders:\nX-Bridge-Secret: ${secretVal}\n\n# Quick webhook test:\ncurl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -H "X-Bridge-Secret: ${secretVal}" \\\n  -d '{"sender":"Alex","text":"Hello from WhatsApp!"}'`;
    }
    if (platform === 'discord') {
      return `# Forward Discord bot messages to your inbox:\ncurl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -H "X-Bridge-Secret: ${secretVal}" \\\n  -d '{"sender":"Alex","channel":"#general","text":"Hey from Discord!"}'`;
    }
    return `# Replit webhook / alert snippet (JS):\nawait fetch("${url}", {\n  method: "POST",\n  headers: {\n    "Content-Type": "application/json",\n    "X-Bridge-Secret": "${secretVal}"\n  },\n  body: JSON.stringify({ sender: "Replit", repl: "my-app", text: "New message or deploy alert!" })\n});`;
  };

  const filteredMessages = (state?.messages || []).filter((m) => {
    if (inboxFilter === 'unread') return !m.read;
    if (inboxFilter === 'whatsapp' || inboxFilter === 'discord' || inboxFilter === 'replit') {
      return m.platform === inboxFilter;
    }
    return true;
  });

  return (
    <div
      data-testid="phone-bridge-view"
      className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#06140e]/85 backdrop-blur-md ${embedded ? '' : 'rounded-none md:rounded-2xl border border-emerald-400/25'}`}
    >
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
            <h1 className="text-base sm:text-lg font-bold text-[#eef5ec] truncate">
              PhoneNo &amp; Linked Apps Inbox
            </h1>
            <p className="text-[11px] text-[#a7f3d0]/80 truncate">
              WhatsApp <span className="text-[#f6d365]">·</span> Discord{' '}
              <span className="text-[#f6d365]">·</span> Replit live webhooks
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadBridge()}
          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-[#eef5ec] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </header>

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

        {loading && !state ? (
          <div className="py-16 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#f6d365]" />
          </div>
        ) : state ? (
          <>
            {/* Phone Number & Webhook Secret */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-white/10 bg-[#05140e]/80 p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <Smartphone className="w-4 h-4" />
                    <h2 className="text-sm font-bold text-white">Link Phone Number</h2>
                  </div>
                  {state.phoneNumber && (
                    <span className="text-[11px] font-semibold text-[#a7f3d0]">
                      {state.phoneVerified ? 'Verified' : 'Saved · Unverified'}
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#a7f3d0]/75 leading-relaxed">
                  Save your number in international format (e.g. +14155550199) to associate WhatsApp messages with your profile.
                </p>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+14155550199"
                    className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl bg-[#04100b] border border-white/15 text-sm text-white placeholder-[#6b8e78] focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
                  />
                  <button
                    type="button"
                    disabled={savingPhone}
                    onClick={() => void handleSavePhone(false)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
                  >
                    {savingPhone ? 'Saving...' : 'Save'}
                  </button>
                  {state.capabilities?.twilioSmsConfigured && (
                    <button
                      type="button"
                      disabled={savingPhone || !phoneInput.trim()}
                      onClick={() => void handleSavePhone(true)}
                      className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-45 text-xs font-semibold text-[#fef3c7] cursor-pointer"
                    >
                      Send SMS Code
                    </button>
                  )}
                </div>

                {!state.capabilities?.twilioSmsConfigured && (
                  <p className="text-[11px] text-[#f6d365]/85">
                    Live SMS OTP is optional and activates once Twilio secrets are configured in the server environment. Webhook forwarding works right away.
                  </p>
                )}

                {state.hasPendingOtp && (
                  <form onSubmit={handleVerifyOtp} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="6-digit SMS code"
                      maxLength={8}
                      className="flex-1 px-3 py-2 rounded-xl bg-[#04100b] border border-[#f6d365]/40 text-sm text-white placeholder-[#6b8e78] tabular-nums"
                    />
                    <button
                      type="submit"
                      disabled={verifyingOtp || otpInput.trim().length < 4}
                      className="px-3.5 py-2 rounded-xl bg-[#b88628] hover:brightness-110 text-xs font-bold text-white cursor-pointer"
                    >
                      {verifyingOtp ? 'Checking...' : 'Verify'}
                    </button>
                  </form>
                )}
              </div>

              {/* Personal Webhook Secret */}
              <div className="rounded-2xl border border-white/10 bg-[#05140e]/80 p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#f6d365]">
                    <KeyRound className="w-4 h-4" />
                    <h2 className="text-sm font-bold text-white">Bridge Webhook Secret</h2>
                  </div>
                  <button
                    type="button"
                    disabled={rotatingSecret}
                    onClick={() => void handleRotateSecret()}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${rotatingSecret ? 'animate-spin' : ''}`} />
                    <span>Rotate Secret</span>
                  </button>
                </div>

                <p className="text-xs text-[#a7f3d0]/75 leading-relaxed">
                  Only incoming requests carrying your secret (<span className="font-mono text-[#eef5ec]">X-Bridge-Secret</span> header or <span className="font-mono text-[#eef5ec]">?token=</span>) are accepted. Secrets are stored SHA-256 hashed on the server.
                </p>

                {revealedSecret ? (
                  <div className="flex items-center gap-2 bg-[#04100b] border border-[#f6d365]/35 rounded-xl px-3 py-2">
                    <code className="flex-1 text-xs text-[#fef3c7] font-mono truncate">
                      {revealedSecret}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copyText('secret', revealedSecret)}
                      className="text-[#f6d365] hover:text-white p-1 rounded cursor-pointer shrink-0"
                      aria-label="Copy webhook secret"
                    >
                      {copiedId === 'secret' ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                ) : (
                  <div className="text-xs text-[#a7f3d0]/70 bg-[#04100b]/70 border border-white/10 rounded-xl px-3 py-2.5 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>Secret is active and hidden. Click Rotate Secret if you need to reveal a fresh key.</span>
                  </div>
                )}
              </div>
            </section>

            {/* Platform Connectors */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {(['whatsapp', 'discord', 'replit'] as BridgePlatform[]).map((platform) => {
                const meta = PLATFORM_META[platform];
                const cfg = state.platforms[platform];
                const webhookUrl = state.webhooks[platform];
                const Icon = meta.Icon;

                return (
                  <div
                    key={platform}
                    className={`rounded-2xl border ${meta.accentBorder} bg-[#05140e]/80 p-4 flex flex-col gap-3`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${meta.accentText}`} />
                        <h3 className="text-sm font-bold text-white">{meta.name}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdatePlatform(platform, { enabled: !cfg.enabled })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                          cfg.enabled
                            ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                            : 'bg-white/5 border-white/10 text-[#a7f3d0]/70 hover:text-white'
                        }`}
                      >
                        {cfg.enabled ? 'Linked' : 'Paused'}
                      </button>
                    </div>

                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={handleDrafts[platform]}
                        onChange={(e) =>
                          setHandleDrafts((prev) => ({ ...prev, [platform]: e.target.value }))
                        }
                        placeholder={meta.handlePlaceholder}
                        aria-label={meta.handleLabel}
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#04100b] border border-white/15 text-xs text-white placeholder-[#6b8e78]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdatePlatform(platform, { handle: handleDrafts[platform] })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Save
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 bg-[#04100b] border border-white/10 rounded-lg px-2.5 py-1.5">
                      <code className="flex-1 text-[11px] text-[#a7f3d0] font-mono truncate">
                        {webhookUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyText(`wh-${platform}`, webhookUrl)}
                        className="text-[#a7f3d0] hover:text-white p-0.5 cursor-pointer shrink-0"
                        aria-label={`Copy ${meta.name} webhook URL`}
                      >
                        {copiedId === `wh-${platform}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setOpenGuide(openGuide === platform ? null : platform)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-[#eef5ec] cursor-pointer"
                      >
                        {openGuide === platform ? 'Hide Setup' : 'Setup Guide'}
                      </button>
                      <button
                        type="button"
                        disabled={testingPlatform === platform}
                        onClick={() => void handleSendTest(platform)}
                        className="py-1.5 px-2.5 rounded-lg bg-[#0e4430] hover:bg-[#145d42] disabled:opacity-50 text-[11px] font-semibold text-[#fef3c7] cursor-pointer"
                      >
                        {testingPlatform === platform ? 'Sending...' : 'Self Test'}
                      </button>
                    </div>

                    {openGuide === platform && (
                      <div className="space-y-1.5">
                        <pre className="p-2.5 rounded-lg bg-[#030b07] border border-white/10 text-[10px] text-[#d1fae5] font-mono overflow-x-auto whitespace-pre-wrap break-all">
                          {getSnippet(platform)}
                        </pre>
                        <button
                          type="button"
                          onClick={() => void copyText(`snip-${platform}`, getSnippet(platform))}
                          className="text-[11px] text-[#f6d365] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedId === `snip-${platform}` ? 'Snippet copied' : 'Copy snippet'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* Unified Live Inbox */}
            <section className="rounded-2xl border border-white/10 bg-[#05140e]/80 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Inbox className="w-4 h-4 text-[#f6d365]" />
                  <h2 className="text-sm sm:text-base font-bold text-white">Unified Live Inbox</h2>
                  <span className="text-xs text-[#a7f3d0]/75 tabular-nums">
                    {state.unreadCount > 0 ? `${state.unreadCount} unread` : `${state.messages.length} messages`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'unread', 'whatsapp', 'discord', 'replit'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setInboxFilter(tab)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer transition-colors ${
                        inboxFilter === tab
                          ? 'bg-[#f6d365]/20 text-[#fef3c7] border border-[#f6d365]/40'
                          : 'text-[#a7f3d0]/75 hover:text-white border border-transparent'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                  {state.unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-[#a7f3d0] inline-flex items-center gap-1 cursor-pointer ml-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Read all</span>
                    </button>
                  )}
                  {filteredMessages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleClearMessages()}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-rose-500/20 text-[11px] font-semibold text-rose-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {filteredMessages.length === 0 ? (
                <div className="py-12 text-center space-y-1">
                  <p className="text-sm font-medium text-[#eef5ec]">No messages in this inbox yet</p>
                  <p className="text-xs text-[#8fb889]">
                    Use a Setup Guide webhook above or click Self Test on WhatsApp, Discord, or Replit to verify live delivery.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredMessages.map((msg) => {
                    const meta = PLATFORM_META[msg.platform];
                    return (
                      <article
                        key={msg.id}
                        className={`rounded-xl border px-4 py-3 flex flex-col gap-1.5 transition-colors ${
                          msg.read
                            ? 'border-white/10 bg-[#071a12]/65'
                            : 'border-[#f6d365]/40 bg-[#0b271b]/85'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="min-w-0 truncate">
                            <span className={`font-bold ${meta.accentText}`}>{meta.name}</span>
                            <span className="mx-1.5 text-[#f6d365]">·</span>
                            <span className="font-semibold text-white">{msg.sender}</span>
                            {msg.channel && (
                              <>
                                <span className="mx-1.5 text-white/30">·</span>
                                <span className="text-[#a7f3d0]/75">{msg.channel}</span>
                              </>
                            )}
                            {msg.isTest && (
                              <>
                                <span className="mx-1.5 text-white/30">·</span>
                                <span className="text-[#f6d365]">Test</span>
                              </>
                            )}
                            <span className="mx-1.5 text-white/30">·</span>
                            <span className="text-[#8fb889] tabular-nums">{formatTime(msg.receivedAt)}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {!msg.read && (
                              <button
                                type="button"
                                onClick={() => void handleMarkOneRead(msg.id)}
                                className="p-1.5 rounded-lg text-[#a7f3d0] hover:text-white hover:bg-white/10 cursor-pointer"
                                title="Mark read"
                                aria-label="Mark read"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onShareTextToChat && (
                              <button
                                type="button"
                                onClick={() => void handleShareMessage(msg)}
                                className="p-1.5 rounded-lg text-[#a7f3d0] hover:text-[#f6d365] hover:bg-white/10 cursor-pointer"
                                title="Forward to active chat"
                                aria-label="Forward to active chat"
                              >
                                <Send className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleDeleteMessage(msg.id)}
                              className="p-1.5 rounded-lg text-[#a7f3d0]/60 hover:text-rose-300 hover:bg-white/10 cursor-pointer"
                              title="Delete message"
                              aria-label="Delete message"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-sm text-[#eef5ec] leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}

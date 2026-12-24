import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Bot,
  Check,
  Copy,
  Dices,
  Gamepad2,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Share2,
  Shuffle,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CHATBOT_MAP,
  CHATBOT_PERSONAS,
  ICEBREAKER_QUESTIONS,
  MAGIC_EIGHT_BALL_ANSWERS,
  formatBotReplyForChat,
  loadBotHistories,
  loadSavedBotNotes,
  saveBotHistories,
  saveSavedBotNotes,
  type AllBotHistories,
  type ChatbotId,
  type ChatbotMessage,
  type ChatbotReplyStyle,
  type SavedBotNote,
} from '@/lib/chatbots';
import { partyAudio } from '@/lib/partyAudio';

interface ChatbotsHubViewProps {
  userId: string;
  activeRoomName?: string | null;
  onShareTextToChat?: (text: string) => Promise<void>;
  onBackToChat: () => void;
}

type HubTab = 'bots' | 'arcade' | 'notes';

interface RollEntry {
  id: string;
  label: string;
  result: string;
}

const TIMER_PRESETS = [
  { label: '1m', seconds: 60 },
  { label: '5m', seconds: 300 },
  { label: '15m', seconds: 900 },
  { label: '25m', seconds: 1500 },
];

export function ChatbotsHubView({
  userId,
  activeRoomName,
  onShareTextToChat,
  onBackToChat,
}: ChatbotsHubViewProps) {
  const [tab, setTab] = useState<HubTab>('bots');
  const [selectedBotId, setSelectedBotId] = useState<ChatbotId>('doom');
  const [replyStyle, setReplyStyle] = useState<ChatbotReplyStyle>('balanced');
  const [histories, setHistories] = useState<AllBotHistories>(() => loadBotHistories(userId));
  const [savedNotes, setSavedNotes] = useState<SavedBotNote[]>(() => loadSavedBotNotes(userId));
  const [draft, setDraft] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Arcade & Tools state
  const [rollLog, setRollLog] = useState<RollEntry[]>([]);
  const [eightBallQuestion, setEightBallQuestion] = useState('');
  const [icebreakerIdx, setIcebreakerIdx] = useState(() =>
    Math.floor(Math.random() * ICEBREAKER_QUESTIONS.length),
  );
  const [timerPresetSec, setTimerPresetSec] = useState(300);
  const [timerLeftSec, setTimerLeftSec] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const activeBot = CHATBOT_MAP[selectedBotId];
  const activeMessages = histories[selectedBotId];

  useEffect(() => {
    setHistories(loadBotHistories(userId));
    setSavedNotes(loadSavedBotNotes(userId));
  }, [userId]);

  useEffect(() => {
    saveBotHistories(userId, histories);
  }, [userId, histories]);

  useEffect(() => {
    saveSavedBotNotes(userId, savedNotes);
  }, [userId, savedNotes]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, selectedBotId, streaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerLeftSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          partyAudio.unlock();
          partyAudio.playDopeGiftChime();
          showNotice('Timer finished!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerRunning]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2600);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const toggleSpeak = (msgId: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showNotice('Voice playback is not supported in this browser.');
      return;
    }
    if (speakingId === msgId) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = selectedBotId === 'nova' ? 1.08 : selectedBotId === 'doom' ? 0.96 : 1.0;
    utter.pitch = selectedBotId === 'nova' ? 1.15 : selectedBotId === 'doom' ? 0.85 : 1.0;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msgId);
    window.speechSynthesis.speak(utter);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      showNotice('Could not copy text.');
    }
  };

  const handleShare = async (text: string, label: string) => {
    if (!onShareTextToChat) return;
    try {
      await onShareTextToChat(text);
      showNotice(`Posted ${label} to ${activeRoomName || 'chat'}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Open a chat room first to share.');
    }
  };

  const isSavedNote = (text: string, botId: ChatbotId) =>
    savedNotes.some((n) => n.botId === botId && n.text === text);

  const toggleSaveNote = (botId: ChatbotId, text: string) => {
    setSavedNotes((prev) => {
      const exists = prev.find((n) => n.botId === botId && n.text === text);
      if (exists) {
        showNotice('Removed from Saved Notes');
        return prev.filter((n) => n.id !== exists.id);
      }
      showNotice('Pinned to Saved Notes');
      return [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          botId,
          text,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ];
    });
  };

  const sendPrompt = async (promptText: string, overrideHistory?: ChatbotMessage[]) => {
    const clean = promptText.trim();
    if (!clean || streaming) return;

    setError(null);
    setDraft('');
    stopSpeaking();

    const targetBot = selectedBotId;
    const baseHistory = overrideHistory ?? histories[targetBot];
    const userMsg: ChatbotMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
      createdAt: new Date().toISOString(),
    };
    const modelMsgId = `m-${Date.now() + 1}`;
    const placeholderMsg: ChatbotMessage = {
      id: modelMsgId,
      role: 'model',
      text: '',
      createdAt: new Date().toISOString(),
    };

    setHistories((prev) => ({
      ...prev,
      [targetBot]: [...baseHistory, userMsg, placeholderMsg],
    }));

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);

    try {
      const res = await fetch('/api/chatbots/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          botId: targetBot,
          style: replyStyle,
          message: clean,
          stream: true,
          history: baseHistory.slice(-14).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not reach the chatbot right now.');
      }

      if (!res.body) {
        throw new Error('Streaming response unavailable.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const rawJson = line.slice(5).trim();
          if (!rawJson) continue;
          let event: { type?: string; text?: string; error?: string } | null = null;
          try {
            event = JSON.parse(rawJson) as { type?: string; text?: string; error?: string };
          } catch {
            continue;
          }
          if (event.type === 'delta' && event.text) {
            accumulated += event.text;
            const snapshot = accumulated;
            setHistories((prev) => ({
              ...prev,
              [targetBot]: prev[targetBot].map((m) =>
                m.id === modelMsgId ? { ...m, text: snapshot } : m,
              ),
            }));
          } else if (event.type === 'error') {
            streamError = event.error || 'The chatbot encountered an error.';
          }
        }
      }

      if (streamError) {
        throw new Error(streamError);
      }

      if (!accumulated.trim()) {
        setHistories((prev) => ({
          ...prev,
          [targetBot]: prev[targetBot].filter((m) => m.id !== modelMsgId),
        }));
        setError('The chatbot returned an empty reply. Try again.');
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setHistories((prev) => ({
          ...prev,
          [targetBot]: prev[targetBot].filter((m) => m.id !== modelMsgId || m.text.trim().length > 0),
        }));
      } else {
        setHistories((prev) => ({
          ...prev,
          [targetBot]: prev[targetBot].filter((m) => m.id !== modelMsgId),
        }));
        setError(err instanceof Error ? err.message : 'Something went wrong while chatting.');
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(draft);
  };

  const handleRegenerateLast = () => {
    if (streaming || activeMessages.length === 0) return;
    const lastUserIdx = [...activeMessages].map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx === -1) return;
    const prompt = activeMessages[lastUserIdx].text;
    const prior = activeMessages.slice(0, lastUserIdx);
    void sendPrompt(prompt, prior);
  };

  const handleClearBotChat = () => {
    abortRef.current?.abort();
    stopSpeaking();
    setHistories((prev) => ({ ...prev, [selectedBotId]: [] }));
    setError(null);
    showNotice(`Cleared chat with ${activeBot.name}`);
  };

  const pushRoll = (label: string, result: string) => {
    partyAudio.unlock();
    const entry: RollEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      result,
    };
    setRollLog((prev) => [entry, ...prev].slice(0, 8));
  };

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const timerProgress =
    timerPresetSec > 0 ? Math.max(0, Math.min(100, (timerLeftSec / timerPresetSec) * 100)) : 0;

  return (
    <div
      data-testid="chatbots-hub-view"
      className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden ios-liquid-panel rounded-none md:rounded-2xl border-0 md:border border-purple-400/25"
      style={{
        background:
          'linear-gradient(155deg, rgba(10, 20, 26, 0.94) 0%, rgba(10, 24, 18, 0.94) 55%, rgba(22, 14, 34, 0.95) 100%)',
      }}
    >
      {/* Header */}
      <header className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToChat}
            className="h-9 px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-[#eef5ec] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Chat</span>
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-black text-[#eef5ec] flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#9CFC33]" />
              <span>AI Chatbots &amp; Lounge</span>
            </h1>
            <p className="text-[11px] text-[#9cb8a2]">
              3 personalities · Also summon in chat with @doom, @sage, or @nova
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/35 border border-white/10">
          <button
            type="button"
            onClick={() => setTab('bots')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'bots' ? 'bg-[#9CFC33] text-[#07130a]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Chatbots</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('arcade')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'arcade' ? 'bg-sky-400 text-[#061522]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Arcade &amp; Tools</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'notes' ? 'bg-purple-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved ({savedNotes.length})</span>
          </button>
        </div>
      </header>

      {notice && (
        <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2 rounded-xl bg-emerald-500/18 border border-emerald-400/40 text-emerald-200 text-xs font-semibold shrink-0">
          {notice}
        </div>
      )}

      {/* TAB 1: 3 AI CHATBOTS */}
      {tab === 'bots' && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Bot Picker Rail */}
          <aside className="lg:w-[270px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/10 p-3 sm:p-4 flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto bg-black/20">
            {CHATBOT_PERSONAS.map((bot) => {
              const isSelected = bot.id === selectedBotId;
              const msgCount = histories[bot.id].length;
              return (
                <button
                  key={bot.id}
                  type="button"
                  data-testid={`chatbot-select-${bot.id}`}
                  onClick={() => {
                    if (streaming) return;
                    stopSpeaking();
                    setError(null);
                    setSelectedBotId(bot.id);
                  }}
                  className={`flex items-center gap-3 p-2.5 sm:p-3 rounded-2xl border text-left transition-all cursor-pointer shrink-0 lg:shrink lg:w-full min-w-[205px] lg:min-w-0 ${
                    isSelected
                      ? `${bot.borderClass} shadow-lg`
                      : 'border-white/10 bg-white/4 hover:bg-white/8'
                  }`}
                  style={isSelected ? { backgroundColor: bot.accentSoft } : undefined}
                >
                  <img
                    src={bot.avatar}
                    alt={bot.name}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white/20"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-black text-white truncate">{bot.name}</span>
                      <span className="text-[10px] font-bold text-slate-300">{bot.handle}</span>
                    </div>
                    <p
                      className="text-[11px] font-semibold truncate"
                      style={{ color: bot.accent }}
                    >
                      {bot.role}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                      {msgCount > 0 ? `${msgCount} message${msgCount === 1 ? '' : 's'}` : 'Ready to chat'}
                    </p>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Active Bot Conversation */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            {/* Bot Sub-header */}
            <div className="px-4 sm:px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-black/15">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={activeBot.avatar}
                  alt={activeBot.name}
                  className="w-8 h-8 rounded-lg object-cover border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-white">{activeBot.name}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${activeBot.badgeClass}`}
                    >
                      {activeBot.role}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">{activeBot.tagline}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-lg bg-black/40 border border-white/10 p-0.5">
                  {(['short', 'balanced', 'detailed'] as ChatbotReplyStyle[]).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setReplyStyle(style)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold capitalize cursor-pointer transition-colors ${
                        replyStyle === style
                          ? 'bg-white/18 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
                {activeMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearBotChat}
                    title={`Clear ${activeBot.name} history`}
                    className="h-8 px-2.5 rounded-lg bg-white/6 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/35 text-slate-300 hover:text-rose-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 min-h-0">
              {activeMessages.length === 0 ? (
                <div className="max-w-xl mx-auto py-6 text-center space-y-5">
                  <img
                    src={activeBot.avatar}
                    alt={activeBot.name}
                    className="w-24 h-24 rounded-3xl object-cover mx-auto border-2 shadow-2xl"
                    style={{ borderColor: activeBot.accent }}
                  />
                  <div className="space-y-1.5">
                    <h2 className="text-lg font-black text-white">Chat with {activeBot.name}</h2>
                    <p className="text-sm text-slate-300 leading-relaxed">{activeBot.greeting}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                    {activeBot.starters.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => void sendPrompt(starter)}
                        className="p-3 rounded-xl bg-white/6 hover:bg-white/12 border border-white/12 hover:border-white/25 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeMessages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  const isLast = idx === activeMessages.length - 1;
                  const saved = !isUser && isSavedNote(msg.text, selectedBotId);
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && (
                        <img
                          src={activeBot.avatar}
                          alt={activeBot.name}
                          className="w-8 h-8 rounded-lg object-cover shrink-0 mt-0.5 border border-white/20"
                        />
                      )}
                      <div className={`max-w-[85%] sm:max-w-[74%] space-y-1.5`}>
                        <div
                          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                            isUser
                              ? 'bg-[#309C48] text-white rounded-br-sm font-medium'
                              : 'bg-white/8 text-[#eef5ec] border border-white/12 rounded-bl-sm'
                          }`}
                        >
                          {msg.text ? (
                            msg.text
                          ) : (
                            <span className="inline-flex items-center gap-2 text-xs text-slate-300">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              {activeBot.name} is thinking…
                            </span>
                          )}
                        </div>

                        {!isUser && msg.text && !(streaming && isLast) && (
                          <div className="flex flex-wrap items-center gap-1 pl-1">
                            <button
                              type="button"
                              onClick={() => void handleCopy(msg.id, msg.text)}
                              className="h-7 px-2 rounded-lg text-[11px] text-slate-400 hover:text-white hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer transition-colors"
                              title="Copy reply"
                            >
                              {copiedId === msg.id ? (
                                <Check className="w-3 h-3 text-emerald-300" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSpeak(msg.id, msg.text)}
                              className={`h-7 px-2 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                speakingId === msg.id
                                  ? 'text-amber-300 bg-amber-400/15'
                                  : 'text-slate-400 hover:text-white hover:bg-white/10'
                              }`}
                              title="Read aloud"
                            >
                              {speakingId === msg.id ? (
                                <VolumeX className="w-3 h-3" />
                              ) : (
                                <Volume2 className="w-3 h-3" />
                              )}
                              <span>{speakingId === msg.id ? 'Stop' : 'Listen'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSaveNote(selectedBotId, msg.text)}
                              className={`h-7 px-2 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                saved
                                  ? 'text-purple-200 bg-purple-500/20'
                                  : 'text-slate-400 hover:text-white hover:bg-white/10'
                              }`}
                              title="Save note"
                            >
                              {saved ? (
                                <BookmarkCheck className="w-3 h-3" />
                              ) : (
                                <Bookmark className="w-3 h-3" />
                              )}
                              <span>{saved ? 'Saved' : 'Save'}</span>
                            </button>
                            {onShareTextToChat && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleShare(
                                    formatBotReplyForChat(selectedBotId, msg.text),
                                    `${activeBot.name}'s reply`,
                                  )
                                }
                                className="h-7 px-2 rounded-lg text-[11px] text-emerald-300 hover:text-emerald-100 hover:bg-emerald-500/15 inline-flex items-center gap-1 cursor-pointer transition-colors"
                                title="Share to active chat room"
                              >
                                <Share2 className="w-3 h-3" />
                                <span>Share to Chat</span>
                              </button>
                            )}
                            {isLast && (
                              <button
                                type="button"
                                onClick={handleRegenerateLast}
                                className="h-7 px-2 rounded-lg text-[11px] text-slate-400 hover:text-white hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer transition-colors"
                                title="Regenerate reply"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Retry</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={scrollEndRef} />
            </div>

            {error && (
              <div className="mx-4 sm:mx-6 mb-2 px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs shrink-0">
                {error}
              </div>
            )}

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="px-4 sm:px-6 py-3 border-t border-white/10 bg-black/25 flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Ask ${activeBot.name} anything...`}
                maxLength={2000}
                disabled={streaming}
                className="flex-1 h-11 px-4 rounded-xl bg-black/45 border border-white/15 focus:border-[#9CFC33]/60 focus:outline-none text-sm text-[#eef5ec] placeholder:text-slate-400 disabled:opacity-60"
              />
              {streaming ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: ARCADE & LOUNGE TOOLS */}
      {tab === 'arcade' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 min-h-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-w-5xl mx-auto">
            {/* Dice, Coin & Magic 8-Ball */}
            <section className="rounded-2xl border border-white/12 bg-black/30 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-white flex items-center gap-2">
                  <Dices className="w-4 h-4 text-[#9CFC33]" />
                  <span>Dice, Coin &amp; Magic 8-Ball</span>
                </h2>
                {rollLog.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRollLog([])}
                    className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    Clear log
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => pushRoll('D6 Roll', `Rolled ${1 + Math.floor(Math.random() * 6)} / 6`)}
                  className="h-11 rounded-xl bg-lime-400/15 hover:bg-lime-400/25 border border-lime-400/35 text-lime-200 text-xs font-extrabold cursor-pointer transition-colors"
                >
                  Roll D6
                </button>
                <button
                  type="button"
                  onClick={() => pushRoll('D20 Roll', `Rolled ${1 + Math.floor(Math.random() * 20)} / 20`)}
                  className="h-11 rounded-xl bg-sky-400/15 hover:bg-sky-400/25 border border-sky-400/35 text-sky-200 text-xs font-extrabold cursor-pointer transition-colors"
                >
                  Roll D20
                </button>
                <button
                  type="button"
                  onClick={() => pushRoll('Coin Flip', Math.random() < 0.5 ? 'Heads' : 'Tails')}
                  className="h-11 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 text-xs font-extrabold cursor-pointer transition-colors"
                >
                  Flip Coin
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = eightBallQuestion.trim();
                  const ans =
                    MAGIC_EIGHT_BALL_ANSWERS[
                      Math.floor(Math.random() * MAGIC_EIGHT_BALL_ANSWERS.length)
                    ];
                  pushRoll(q ? `8-Ball: "${q}"` : 'Magic 8-Ball', ans);
                  setEightBallQuestion('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={eightBallQuestion}
                  onChange={(e) => setEightBallQuestion(e.target.value)}
                  placeholder="Ask the Magic 8-Ball a yes/no question..."
                  maxLength={120}
                  className="flex-1 h-10 px-3 rounded-xl bg-black/45 border border-white/15 focus:border-purple-400/60 focus:outline-none text-xs text-white placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  className="h-10 px-3.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
                >
                  Ask
                </button>
              </form>

              <div className="space-y-2 max-h-56 overflow-y-auto">
                {rollLog.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4 border border-dashed border-white/10 rounded-xl">
                    Tap a button above to roll or ask the 8-Ball.
                  </p>
                ) : (
                  rollLog.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10"
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 truncate">
                          {entry.label}
                        </p>
                        <p className="text-sm font-black text-white">{entry.result}</p>
                      </div>
                      {onShareTextToChat && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleShare(`🎲 ${entry.label} → **${entry.result}**`, entry.label)
                          }
                          className="h-7 px-2.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Post</span>
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Focus / Hangout Timer */}
            <section className="rounded-2xl border border-white/12 bg-black/30 p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-white flex items-center gap-2">
                  <Timer className="w-4 h-4 text-sky-300" />
                  <span>Focus &amp; Match Timer</span>
                </h2>
                <div className="flex items-center gap-1">
                  {TIMER_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerPresetSec(p.seconds);
                        setTimerLeftSec(p.seconds);
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                        timerPresetSec === p.seconds
                          ? 'bg-sky-400 text-[#061522]'
                          : 'bg-white/8 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-center space-y-3 py-4">
                <div className="text-5xl font-black tracking-tight tabular-nums text-white">
                  {formatTimer(timerLeftSec)}
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-[#9CFC33] transition-all duration-500"
                    style={{ width: `${timerProgress}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    partyAudio.unlock();
                    if (timerLeftSec === 0) setTimerLeftSec(timerPresetSec);
                    setTimerRunning((v) => !v);
                  }}
                  className="h-10 px-5 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#05131f] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{timerRunning ? 'Pause' : 'Start'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerLeftSec(timerPresetSec);
                  }}
                  className="h-10 px-4 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </section>

            {/* Icebreaker Generator */}
            <section className="rounded-2xl border border-white/12 bg-black/30 p-5 space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-black text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-300" />
                  <span>Group Icebreaker Spark</span>
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setIcebreakerIdx((i) => (i + 1) % ICEBREAKER_QUESTIONS.length)
                    }
                    className="h-8 px-3 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Next Question</span>
                  </button>
                  {onShareTextToChat && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleShare(
                          `💬 Icebreaker: ${ICEBREAKER_QUESTIONS[icebreakerIdx]}`,
                          'icebreaker',
                        )
                      }
                      className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Post to Chat</span>
                    </button>
                  )}
                </div>
              </div>
              <p className="text-base sm:text-lg font-bold text-[#eef5ec] bg-white/5 border border-white/10 rounded-xl px-4 py-4">
                “{ICEBREAKER_QUESTIONS[icebreakerIdx]}”
              </p>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: SAVED BOT NOTES */}
      {tab === 'notes' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 min-h-0">
          <div className="max-w-4xl mx-auto space-y-3">
            {savedNotes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-xs text-slate-400">
                No saved notes yet. Click <strong>Save</strong> on any reply from Doom, Sage, or Nova to keep it here.
              </div>
            ) : (
              savedNotes.map((note) => {
                const bot = CHATBOT_MAP[note.botId];
                return (
                  <div
                    key={note.id}
                    className="rounded-2xl border border-white/12 bg-white/5 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <img
                          src={bot.avatar}
                          alt={bot.name}
                          className="w-7 h-7 rounded-lg object-cover border border-white/20"
                        />
                        <span className="text-xs font-black text-white">{bot.name}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${bot.badgeClass}`}
                        >
                          {bot.role}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleCopy(note.id, note.text)}
                          className="h-7 px-2 rounded-lg text-[11px] text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === note.id ? (
                            <Check className="w-3 h-3 text-emerald-300" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedId === note.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        {onShareTextToChat && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleShare(formatBotReplyForChat(note.botId, note.text), `${bot.name} note`)
                            }
                            className="h-7 px-2 rounded-lg text-[11px] text-emerald-300 hover:bg-emerald-500/15 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Share2 className="w-3 h-3" />
                            <span>Share</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setSavedNotes((prev) => prev.filter((n) => n.id !== note.id))
                          }
                          className="h-7 w-7 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                          aria-label="Delete saved note"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-[#eef5ec] leading-relaxed whitespace-pre-wrap break-words">
                      {note.text}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

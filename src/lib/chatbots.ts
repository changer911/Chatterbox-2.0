import doomAvatar from '@/assets/images/bot_doom_avatar_1798091911984.jpg';
import sageAvatar from '@/assets/images/bot_sage_avatar_1798091911028.jpg';
import novaAvatar from '@/assets/images/bot_nova_avatar_1798091913907.jpg';

export type ChatbotId = 'doom' | 'sage' | 'nova';
export type ChatbotReplyStyle = 'short' | 'balanced' | 'detailed';

export interface ChatbotPersona {
  id: ChatbotId;
  name: string;
  handle: string;
  role: string;
  tagline: string;
  accent: string;
  accentSoft: string;
  borderClass: string;
  badgeClass: string;
  avatar: string;
  greeting: string;
  starters: string[];
}

export interface ChatbotMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: string;
}

export interface SavedBotNote {
  id: string;
  botId: ChatbotId;
  text: string;
  createdAt: string;
}

export const CHATBOT_PERSONAS: ChatbotPersona[] = [
  {
    id: 'doom',
    name: 'Doom',
    handle: '@doom',
    role: 'Strategist & Banter',
    tagline: 'Sharp comebacks, group hype, movie takes, and comic trivia.',
    accent: '#9CFC33',
    accentSoft: 'rgba(156, 252, 51, 0.14)',
    borderClass: 'border-lime-400/45',
    badgeClass: 'text-lime-300 bg-lime-400/15 border-lime-400/35',
    avatar: doomAvatar,
    greeting: 'The room finally got interesting. Drop a hot take, a trivia challenge, or something that needs a clever comeback.',
    starters: [
      'Give the group a dramatic entrance line',
      'Roast my sleep schedule lightly',
      'Drop a tough Marvel trivia question',
      'Help me pick a squad name for game night',
    ],
  },
  {
    id: 'sage',
    name: 'Sage',
    handle: '@sage',
    role: 'Study & Code Helper',
    tagline: 'Clear step-by-step help for coding, studying, writing, and ideas.',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    borderClass: 'border-sky-400/45',
    badgeClass: 'text-sky-300 bg-sky-400/15 border-sky-400/35',
    avatar: sageAvatar,
    greeting: 'Ready when you are. Share a problem, a snippet to debug, or a topic you want explained simply.',
    starters: [
      'Explain async/await like I am new to coding',
      'Summarize how to study effectively in 20 minutes',
      'Write a friendly message announcing a group hangout',
      'Give me a 3-step plan to finish a big project',
    ],
  },
  {
    id: 'nova',
    name: 'Nova',
    handle: '@nova',
    role: 'Games & Stories',
    tagline: 'Interactive adventures, riddles, Would You Rather, and plot twists.',
    accent: '#c084fc',
    accentSoft: 'rgba(192, 132, 252, 0.15)',
    borderClass: 'border-purple-400/45',
    badgeClass: 'text-purple-200 bg-purple-400/15 border-purple-400/35',
    avatar: novaAvatar,
    greeting: 'Portals open! Want a quick mini-adventure, a brain-bending riddle, or a round of Would You Rather?',
    starters: [
      'Start a short sci-fi text adventure with 3 choices',
      'Hit me with a clever riddle (no answer yet!)',
      'Give us a hilarious Would You Rather question',
      'Invent a superpower and a silly weakness for it',
    ],
  },
];

export const CHATBOT_MAP: Record<ChatbotId, ChatbotPersona> = {
  doom: CHATBOT_PERSONAS[0],
  sage: CHATBOT_PERSONAS[1],
  nova: CHATBOT_PERSONAS[2],
};

export function parseBotMention(
  rawText: string,
): { botId: ChatbotId; prompt: string } | null {
  const match = rawText.trim().match(/^@(doom|sage|nova)\b[\s,:;-]*([\s\S]+)$/i);
  if (!match) return null;
  const botId = match[1].toLowerCase() as ChatbotId;
  const prompt = match[2].trim();
  if (!prompt) return null;
  return { botId, prompt };
}

export function formatBotReplyForChat(botId: ChatbotId, text: string): string {
  const bot = CHATBOT_MAP[botId];
  const emoji = botId === 'doom' ? '⚡' : botId === 'sage' ? '📘' : '✨';
  const trimmed = text.trim();
  const capped = trimmed.length > 900 ? `${trimmed.slice(0, 897)}...` : trimmed;
  return `${emoji} [${bot.name}] ${capped}`;
}

export function getHistoryStorageKey(userId: string): string {
  return `the_change_chatbot_history_v1_${userId}`;
}

export function getNotesStorageKey(userId: string): string {
  return `the_change_chatbot_notes_v1_${userId}`;
}

export type AllBotHistories = Record<ChatbotId, ChatbotMessage[]>;

export function emptyBotHistories(): AllBotHistories {
  return { doom: [], sage: [], nova: [] };
}

export function loadBotHistories(userId: string): AllBotHistories {
  try {
    const raw = localStorage.getItem(getHistoryStorageKey(userId));
    if (!raw) return emptyBotHistories();
    const parsed = JSON.parse(raw) as Partial<AllBotHistories>;
    const sanitize = (list: unknown): ChatbotMessage[] =>
      Array.isArray(list)
        ? list
            .filter(
              (m): m is ChatbotMessage =>
                Boolean(m) &&
                typeof m === 'object' &&
                typeof (m as ChatbotMessage).id === 'string' &&
                ((m as ChatbotMessage).role === 'user' || (m as ChatbotMessage).role === 'model') &&
                typeof (m as ChatbotMessage).text === 'string' &&
                typeof (m as ChatbotMessage).createdAt === 'string',
            )
            .slice(-60)
        : [];
    return {
      doom: sanitize(parsed.doom),
      sage: sanitize(parsed.sage),
      nova: sanitize(parsed.nova),
    };
  } catch {
    return emptyBotHistories();
  }
}

export function saveBotHistories(userId: string, histories: AllBotHistories): void {
  try {
    const trimmed: AllBotHistories = {
      doom: histories.doom.slice(-60),
      sage: histories.sage.slice(-60),
      nova: histories.nova.slice(-60),
    };
    localStorage.setItem(getHistoryStorageKey(userId), JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedBotNotes(userId: string): SavedBotNote[] {
  try {
    const raw = localStorage.getItem(getNotesStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (n): n is SavedBotNote =>
          Boolean(n) &&
          typeof n === 'object' &&
          typeof (n as SavedBotNote).id === 'string' &&
          ((n as SavedBotNote).botId === 'doom' ||
            (n as SavedBotNote).botId === 'sage' ||
            (n as SavedBotNote).botId === 'nova') &&
          typeof (n as SavedBotNote).text === 'string',
      )
      .slice(0, 80);
  } catch {
    return [];
  }
}

export function saveSavedBotNotes(userId: string, notes: SavedBotNote[]): void {
  try {
    localStorage.setItem(getNotesStorageKey(userId), JSON.stringify(notes.slice(0, 80)));
  } catch {
    // Ignore storage quota errors
  }
}

export const MAGIC_EIGHT_BALL_ANSWERS: string[] = [
  'It is certain.',
  'Outlook looks good.',
  'Without a doubt.',
  'Signs point to yes.',
  'Most likely — go for it.',
  'Ask again after a snack.',
  'Reply hazy, try again.',
  'Cannot predict right now.',
  'Better not tell you yet.',
  'Don’t count on it.',
  'My sources say no.',
  'Very doubtful.',
];

export const ICEBREAKER_QUESTIONS: string[] = [
  'If you could instantly master one hobby overnight, what would it be?',
  'What song is permanently stuck in your head right now?',
  'You get a free plane ticket anywhere tomorrow — where are you landing?',
  'What movie or show do you wish you could watch again for the very first time?',
  'Late-night ramen, tacos, or pizza? Defend your pick.',
  'What is the best co-op game you have ever played with friends?',
  'If our group chat had a theme song, what track would it be?',
  'Super speed, teleportation, or stopping time — which one and why?',
  'What is one small win from this week you are proud of?',
  'Morning person or permanent night owl?',
  'Drop an unpopular food opinion you stand by 100%.',
  'Which fictional universe would you actually survive in for a whole week?',
];

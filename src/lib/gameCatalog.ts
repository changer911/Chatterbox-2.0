import { BUILTIN_GAMES_A, type BuiltinGameDef } from './builtinGamesA';
import { BUILTIN_GAMES_B } from './builtinGamesB';

export type GameCategory = 'Action' | 'Arcade' | 'Puzzle' | 'Reflex' | 'Classic' | 'Chill';

export const GAME_PASS_COST_DOPES = 10;
export const GAME_PASS_DURATION_MINUTES = 30;
export const GAME_PASS_DURATION_MS = GAME_PASS_DURATION_MINUTES * 60 * 1000;

export function getGamePassRemainingMs(expiresAt?: string | null, nowMs = Date.now()): number {
  if (!expiresAt) return 0;
  const exp = new Date(expiresAt).getTime();
  if (!Number.isFinite(exp) || exp <= nowMs) return 0;
  return exp - nowMs;
}

export const GAME_CATEGORIES: GameCategory[] = [
  'Action',
  'Arcade',
  'Puzzle',
  'Reflex',
  'Classic',
  'Chill',
];

export interface CommunityGame {
  id: string;
  title: string;
  description: string;
  category: GameCategory;
  accent: string;
  creatorId: string;
  creatorName: string;
  code: string;
  plays: number;
  likeCount: number;
  likedByMe: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UnifiedGame {
  id: string;
  source: 'builtin' | 'community';
  title: string;
  description: string;
  category: GameCategory;
  accent: string;
  emoji: string;
  controls: string;
  creatorId?: string;
  creatorName: string;
  plays?: number;
  likeCount?: number;
  likedByMe?: boolean;
  code: string;
}

export const BUILTIN_GAMES: BuiltinGameDef[] = [...BUILTIN_GAMES_A, ...BUILTIN_GAMES_B];

export function toUnifiedBuiltin(game: BuiltinGameDef): UnifiedGame {
  return {
    id: game.id,
    source: 'builtin',
    title: game.title,
    description: game.description,
    category: game.category,
    accent: game.accent,
    emoji: game.emoji,
    controls: game.controls,
    creatorName: 'The Change Arcade',
    code: game.code,
  };
}

export function toUnifiedCommunity(game: CommunityGame): UnifiedGame {
  const emojiMap: Record<GameCategory, string> = {
    Action: '⚔️',
    Arcade: '🕹️',
    Puzzle: '🧩',
    Reflex: '⚡',
    Classic: '🏆',
    Chill: '🌙',
  };
  return {
    id: game.id,
    source: 'community',
    title: game.title,
    description: game.description,
    category: game.category,
    accent: game.accent,
    emoji: emojiMap[game.category] || '🎮',
    controls: 'Custom Controls',
    creatorId: game.creatorId,
    creatorName: game.creatorName,
    plays: game.plays,
    likeCount: game.likeCount,
    likedByMe: game.likedByMe,
    code: game.code,
  };
}

export interface MakerTemplate {
  id: string;
  label: string;
  title: string;
  category: GameCategory;
  description: string;
  code: string;
}

export const MAKER_TEMPLATES: MakerTemplate[] = [
  {
    id: 'tpl-blank',
    label: 'Blank Canvas',
    title: 'My Neon Game',
    category: 'Arcade',
    description: 'Custom canvas starter with score & restart loop.',
    code: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{margin:0;height:100%;overflow:hidden;background:#07130d;color:#eef5ec;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center}
canvas{border:1px solid rgba(156,252,51,.35);border-radius:14px;background:#040a07;max-width:94vw;max-height:76vh}
.hud{margin-bottom:10px;font-weight:800;font-size:14px}
button{margin-left:12px;background:#309C48;color:#fff;border:0;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer}
</style></head><body>
<div class="hud">Score: <span id="score" style="color:#9CFC33">0</span><button id="rst">Reset</button></div>
<canvas id="game" width="460" height="320"></canvas>
<script>
const c = document.getElementById('game'), ctx = c.getContext('2d');
let x = 230, y = 160, score = 0;
c.addEventListener('pointerdown', (e) => {
  const r = c.getBoundingClientRect();
  x = (e.clientX - r.left) * (c.width / r.width);
  y = (e.clientY - r.top) * (c.height / r.height);
  score++;
  document.getElementById('score').textContent = score;
});
document.getElementById('rst').onclick = () => {
  score = 0; x = 230; y = 160;
  document.getElementById('score').textContent = 0;
};
function loop() {
  ctx.fillStyle = '#040a07'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#9CFC33';
  ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
  requestAnimationFrame(loop);
}
loop();
</script></body></html>`,
  },
  {
    id: 'tpl-bounce',
    label: 'Bouncing Orb',
    title: 'Neon Orb Click',
    category: 'Reflex',
    description: 'Catch the bouncing glowing orb to rack up points!',
    code: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{margin:0;height:100%;overflow:hidden;background:#07130d;color:#fff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center}
canvas{border:1px solid rgba(56,189,248,.4);border-radius:14px;background:#030912;max-width:94vw;max-height:76vh}
</style></head><body>
<div style="margin-bottom:8px;font-weight:800">Score: <span id="s" style="color:#38bdf8">0</span></div>
<canvas id="c" width="460" height="320"></canvas>
<script>
const c=document.getElementById('c'),x=c.getContext('2d');
let bx=200,by=140,vx=3.4,vy=2.8,s=0;
c.addEventListener('pointerdown',e=>{
  const r=c.getBoundingClientRect(),mx=(e.clientX-r.left)*(460/r.width),my=(e.clientY-r.top)*(320/r.height);
  if(Math.hypot(mx-bx,my-by)<28){s++;vx*=1.06;vy*=1.06;document.getElementById('s').textContent=s}
});
function loop(){
  bx+=vx;by+=vy;
  if(bx<22||bx>438)vx=-vx;if(by<22||by>298)vy=-vy;
  x.fillStyle='#030912';x.fillRect(0,0,460,320);
  x.fillStyle='#38bdf8';x.beginPath();x.arc(bx,by,22,0,Math.PI*2);x.fill();
  requestAnimationFrame(loop);
}
loop();
</script></body></html>`,
  },
];

export const AI_GAME_IDEAS: string[] = [
  'Make a neon dodge game with falling lasers and health hearts',
  'Create a cozy fishing mini-game with a bouncing bobber',
  'Build a 2-player air hockey table game',
  'Make a fast math quiz racer with a combo multiplier',
  'Build a mini tower-defense shooter against square waves',
];

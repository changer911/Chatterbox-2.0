import type { ReactNode } from 'react';
import type { StickerRenderCtx } from './stickerTypes';

export function renderGamingCosmicSticker(id: string, { g, u }: StickerRenderCtx): ReactNode | null {
  switch (id) {
    // ── GAMING PACK (10) ─────────────────────────────────────────────────────
    case 'clutch_win':
      return (
        <g>
          <defs>
            <linearGradient id={g('bg')} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9cfc33" />
              <stop offset="100%" stopColor="#16a34a" />
            </linearGradient>
          </defs>
          <ellipse cx="50" cy="88" rx="24" ry="5" fill="#052e16" opacity="0.35" />
          <g className="stk-body-bounce">
            <polygon points="50,12 84,32 84,70 50,88 16,70 16,32" fill={u('bg')} stroke="#052e16" strokeWidth="3" strokeLinejoin="round" />
            <polygon points="50,20 76,35 76,66 50,80 24,66 24,35" fill="#0b2e19" opacity="0.28" />
            <path className="stk-bolt-pulse" d="M54 24 L34 52 H48 L44 76 L68 46 H53 Z" fill="#fef08a" stroke="#052e16" strokeWidth="2.4" strokeLinejoin="round" />
          </g>
          <text x="50" y="96" textAnchor="middle" fill="#9cfc33" stroke="#052e16" strokeWidth="3" paintOrder="stroke" fontSize="13" fontWeight="900">CLUTCH!</text>
        </g>
      );

    case 'afk_brb':
      return (
        <g>
          <defs>
            <linearGradient id={g('cup')} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
          </defs>
          <g className="stk-ghost-float">
            <rect x="18" y="34" width="64" height="40" rx="10" fill="#1e293b" stroke="#0f172a" strokeWidth="3" />
            <rect x="24" y="40" width="52" height="28" rx="6" fill={u('cup')} />
            <text x="50" y="60" textAnchor="middle" fill="#0f172a" fontSize="18" fontWeight="900">BRB</text>
            <path className="stk-blink" d="M40 24 L48 16 M52 24 L60 16" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
            <circle className="stk-pop-float" cx="80" cy="24" r="6" fill="#38bdf8" stroke="#0f172a" strokeWidth="2" />
            <rect x="44" y="74" width="12" height="8" rx="2" fill="#475569" stroke="#0f172a" strokeWidth="2" />
            <rect x="34" y="81" width="32" height="6" rx="3" fill="#334155" stroke="#0f172a" strokeWidth="2" />
          </g>
        </g>
      );

    case 'gg_wp':
      return (
        <g>
          <defs>
            <linearGradient id={g('badge')} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
          </defs>
          <g className="stk-crown">
            <circle cx="50" cy="50" r="36" fill={u('badge')} stroke="#1e1b4b" strokeWidth="3" />
            <circle cx="50" cy="50" r="29" fill="none" stroke="#e0f2fe" strokeWidth="2.5" strokeDasharray="6 4" className="stk-sun-spin" />
            <text x="50" y="48" textAnchor="middle" fill="#ffffff" stroke="#1e1b4b" strokeWidth="2.5" paintOrder="stroke" fontSize="22" fontWeight="900">GG</text>
            <text x="50" y="67" textAnchor="middle" fill="#fde047" stroke="#1e1b4b" strokeWidth="2" paintOrder="stroke" fontSize="14" fontWeight="900">WP</text>
          </g>
          <circle className="stk-blink" cx="18" cy="22" r="4" fill="#fde047" />
          <circle className="stk-blink" style={{ animationDelay: '0.4s' }} cx="82" cy="24" r="4.5" fill="#9cfc33" />
        </g>
      );

    case 'boss_fight':
      return (
        <g>
          <defs>
            <radialGradient id={g('skull')} cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fca5a5" />
              <stop offset="55%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </radialGradient>
          </defs>
          <g className="stk-shook">
            <path d="M22 44 C22 20 78 20 78 44 C78 60 69 66 65 72 V82 H35 V72 C31 66 22 60 22 44 Z" fill={u('skull')} stroke="#450a0a" strokeWidth="3" />
            <path d="M28 28 L16 14 L34 22 Z" fill="#fef08a" stroke="#450a0a" strokeWidth="2" />
            <path d="M72 28 L84 14 L66 22 Z" fill="#fef08a" stroke="#450a0a" strokeWidth="2" />
            <ellipse className="stk-bolt-pulse" cx="38" cy="48" rx="8" ry="6" fill="#fef08a" />
            <ellipse className="stk-bolt-pulse" cx="62" cy="48" rx="8" ry="6" fill="#fef08a" />
            <path d="M40 72 V82 M50 72 V82 M60 72 V82" stroke="#450a0a" strokeWidth="2.6" />
          </g>
          <text x="50" y="96" textAnchor="middle" fill="#fca5a5" stroke="#450a0a" strokeWidth="3" paintOrder="stroke" fontSize="12" fontWeight="900">BOSS!</text>
        </g>
      );

    case 'level_up':
      return (
        <g>
          <defs>
            <linearGradient id={g('arrow')} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#bbf7d0" />
            </linearGradient>
          </defs>
          <g className="stk-rocket">
            <path d="M50 12 L82 46 H64 V82 H36 V46 H18 Z" fill={u('arrow')} stroke="#052e16" strokeWidth="3" strokeLinejoin="round" />
            <text x="50" y="61" textAnchor="middle" fill="#052e16" fontSize="14" fontWeight="900">LVL+</text>
          </g>
          <path className="stk-confetti-shoot" d="M22 24 L26 16 L30 24 Z" fill="#facc15" />
          <path className="stk-confetti-shoot" style={{ animationDelay: '0.35s' }} d="M72 22 L76 14 L80 22 Z" fill="#e879f9" />
          <circle className="stk-blink" cx="16" cy="60" r="4" fill="#38bdf8" />
          <circle className="stk-blink" style={{ animationDelay: '0.3s' }} cx="84" cy="58" r="4" fill="#fde047" />
        </g>
      );

    case 'rage_quit':
      return (
        <g>
          <defs>
            <radialGradient id={g('face')} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="60%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </radialGradient>
          </defs>
          <g className="stk-shook">
            <circle cx="50" cy="54" r="29" fill={u('face')} stroke="#450a0a" strokeWidth="3" />
            <path d="M30 42 L44 50 M70 42 L56 50" stroke="#fef08a" strokeWidth="4" strokeLinecap="round" />
            <circle cx="38" cy="54" r="4" fill="#450a0a" />
            <circle cx="62" cy="54" r="4" fill="#450a0a" />
            <rect x="34" y="66" width="32" height="10" rx="4" fill="#450a0a" />
            <path d="M38 69 H62" stroke="#f8fafc" strokeWidth="3" strokeDasharray="5 3" />
          </g>
          <path className="stk-steam" d="M22 30 Q14 18 24 12" fill="none" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" />
          <path className="stk-steam" style={{ animationDelay: '0.35s' }} d="M78 30 Q86 18 76 12" fill="none" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" />
        </g>
      );

    case 'speed_run':
      return (
        <g>
          <defs>
            <linearGradient id={g('watch')} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <g className="stk-body-bounce">
            <rect x="42" y="10" width="16" height="8" rx="3" fill="#facc15" stroke="#082f49" strokeWidth="2.5" />
            <circle cx="50" cy="54" r="32" fill={u('watch')} stroke="#082f49" strokeWidth="3" />
            <circle cx="50" cy="54" r="24" fill="#f0f9ff" stroke="#082f49" strokeWidth="2" />
            <g className="stk-sun-spin" style={{ transformOrigin: '50px 54px' }}>
              <line x1="50" y1="54" x2="50" y2="34" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
            </g>
            <circle cx="50" cy="54" r="4" fill="#082f49" />
          </g>
          <path className="stk-bolt-pulse" d="M8 46 H22 M6 56 H20 M10 66 H24" stroke="#9cfc33" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );

    case 'loot_chest':
      return (
        <g>
          <defs>
            <linearGradient id={g('gold')} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <g className="stk-body-bounce">
            <rect x="18" y="42" width="64" height="36" rx="6" fill="#78350f" stroke="#292524" strokeWidth="3" />
            <path d="M18 44 C18 24 82 24 82 44 Z" fill="#92400e" stroke="#292524" strokeWidth="3" />
            <rect x="18" y="41" width="64" height="7" fill={u('gold')} stroke="#292524" strokeWidth="2" />
            <rect x="42" y="38" width="16" height="16" rx="3" fill={u('gold')} stroke="#292524" strokeWidth="2.5" />
            <circle cx="50" cy="46" r="3" fill="#292524" />
          </g>
          <circle className="stk-coin-rain" cx="34" cy="18" r="5" fill="#fde047" stroke="#78350f" strokeWidth="1.5" />
          <circle className="stk-coin-rain" style={{ animationDelay: '0.35s' }} cx="66" cy="16" r="5" fill="#fde047" stroke="#78350f" strokeWidth="1.5" />
        </g>
      );

    case 'noob_ez':
      return (
        <g>
          <defs>
            <linearGradient id={g('ez')} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>
          <g className="stk-groove">
            <rect x="12" y="24" width="76" height="52" rx="16" fill={u('ez')} stroke="#2e1065" strokeWidth="3" />
            <path d="M22 34 H78" stroke="#f5d0fe" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
            <text x="50" y="61" textAnchor="middle" fill="#ffffff" stroke="#2e1065" strokeWidth="3" paintOrder="stroke" fontSize="30" fontWeight="900">EZ!</text>
          </g>
          <circle className="stk-blink" cx="18" cy="16" r="4" fill="#9cfc33" />
          <circle className="stk-blink" style={{ animationDelay: '0.4s' }} cx="84" cy="82" r="4" fill="#fde047" />
        </g>
      );

    case 'headshot_ping':
      return (
        <g>
          <g className="stk-sun-spin" style={{ transformOrigin: '50px 50px' }}>
            <circle cx="50" cy="50" r="32" fill="none" stroke="#ef4444" strokeWidth="5" strokeDasharray="18 10" />
          </g>
          <circle cx="50" cy="50" r="20" fill="none" stroke="#f8fafc" strokeWidth="3.5" />
          <circle className="stk-bolt-pulse" cx="50" cy="50" r="8" fill="#ef4444" />
          <line x1="50" y1="8" x2="50" y2="28" stroke="#9cfc33" strokeWidth="4" strokeLinecap="round" />
          <line x1="50" y1="72" x2="50" y2="92" stroke="#9cfc33" strokeWidth="4" strokeLinecap="round" />
          <line x1="8" y1="50" x2="28" y2="50" stroke="#9cfc33" strokeWidth="4" strokeLinecap="round" />
          <line x1="72" y1="50" x2="92" y2="50" stroke="#9cfc33" strokeWidth="4" strokeLinecap="round" />
        </g>
      );

    // ── COSMIC PACK (10) ─────────────────────────────────────────────────────
    case 'ufo_abduct':
      return (
        <g>
          <defs>
            <linearGradient id={g('beam')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#9cfc33" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#22c55e" stopOpacity="0.05" />
            </linearGradient>
          </defs>
          <polygon points="36,48 64,48 82,92 18,92" fill={u('beam')} className="stk-blink" />
          <g className="stk-ghost-float">
            <path d="M32 38 C32 20 68 20 68 38 Z" fill="#a5f3fc" stroke="#083344" strokeWidth="2.8" />
            <ellipse cx="50" cy="40" rx="36" ry="12" fill="#64748b" stroke="#0f172a" strokeWidth="3" />
            <circle className="stk-bolt-pulse" cx="30" cy="41" r="3.5" fill="#fde047" />
            <circle className="stk-bolt-pulse" style={{ animationDelay: '0.2s' }} cx="50" cy="44" r="3.5" fill="#9cfc33" />
            <circle className="stk-bolt-pulse" style={{ animationDelay: '0.4s' }} cx="70" cy="41" r="3.5" fill="#f472b6" />
          </g>
        </g>
      );

    case 'meteor_strike':
      return (
        <g>
          <g className="stk-flame">
            <path d="M16 14 L56 44 L36 62 Z" fill="#f97316" opacity="0.85" />
            <path d="M26 12 L62 42 L48 52 Z" fill="#fde047" opacity="0.9" />
          </g>
          <g className="stk-body-bounce">
            <circle cx="58" cy="58" r="24" fill="#78716c" stroke="#1c1917" strokeWidth="3" />
            <circle cx="50" cy="50" r="6" fill="#44403c" />
            <circle cx="67" cy="63" r="5" fill="#57534e" />
            <circle cx="64" cy="48" r="3.5" fill="#292524" />
          </g>
        </g>
      );

    case 'galaxy_brain':
      return (
        <g>
          <defs>
            <radialGradient id={g('neb')} cx="40%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#f0abfc" />
              <stop offset="55%" stopColor="#7e22ce" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </radialGradient>
          </defs>
          <g className="stk-pop-float">
            <circle cx="38" cy="48" r="20" fill={u('neb')} stroke="#1e1b4b" strokeWidth="2.8" />
            <circle cx="62" cy="48" r="20" fill={u('neb')} stroke="#1e1b4b" strokeWidth="2.8" />
            <circle cx="50" cy="36" r="18" fill={u('neb')} stroke="#1e1b4b" strokeWidth="2.8" />
            <ellipse cx="50" cy="50" rx="22" ry="8" fill="none" stroke="#38bdf8" strokeWidth="2.5" transform="rotate(-18 50 50)" />
            <circle className="stk-blink" cx="35" cy="42" r="2.8" fill="#fef08a" />
            <circle className="stk-blink" style={{ animationDelay: '0.35s' }} cx="66" cy="44" r="3" fill="#ffffff" />
            <circle className="stk-blink" style={{ animationDelay: '0.6s' }} cx="50" cy="30" r="2.5" fill="#9cfc33" />
          </g>
        </g>
      );

    case 'portal_jump':
      return (
        <g>
          <g className="stk-sun-spin" style={{ transformOrigin: '50px 50px' }}>
            <circle cx="50" cy="50" r="36" fill="none" stroke="#9cfc33" strokeWidth="6" strokeDasharray="16 8" />
            <circle cx="50" cy="50" r="26" fill="none" stroke="#38bdf8" strokeWidth="5" strokeDasharray="12 8" />
            <circle cx="50" cy="50" r="16" fill="none" stroke="#e879f9" strokeWidth="4" strokeDasharray="8 6" />
          </g>
          <circle className="stk-bolt-pulse" cx="50" cy="50" r="9" fill="#f8fafc" />
        </g>
      );

    case 'moon_chill':
      return (
        <g>
          <g className="stk-ghost-float">
            <path d="M62 18 A32 32 0 1 0 80 68 A25 25 0 1 1 62 18 Z" fill="#fef08a" stroke="#713f12" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="38" cy="48" r="4" fill="#ca8a04" opacity="0.45" />
            <circle cx="52" cy="70" r="3.5" fill="#ca8a04" opacity="0.45" />
          </g>
          <circle className="stk-blink" cx="72" cy="26" r="3.5" fill="#ffffff" />
          <circle className="stk-blink" style={{ animationDelay: '0.45s' }} cx="82" cy="42" r="2.5" fill="#38bdf8" />
          <circle className="stk-blink" style={{ animationDelay: '0.75s' }} cx="24" cy="22" r="3" fill="#e879f9" />
        </g>
      );

    case 'alien_vibing':
      return (
        <g>
          <defs>
            <radialGradient id={g('alien')} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#bef264" />
              <stop offset="65%" stopColor="#4ade80" />
              <stop offset="100%" stopColor="#15803d" />
            </radialGradient>
          </defs>
          <g className="stk-groove">
            <path d="M22 44 C22 18 78 18 78 44 C78 66 60 84 50 84 C40 84 22 66 22 44 Z" fill={u('alien')} stroke="#052e16" strokeWidth="3" />
            <ellipse cx="36" cy="48" rx="9" ry="13" transform="rotate(-18 36 48)" fill="#052e16" />
            <ellipse cx="64" cy="48" rx="9" ry="13" transform="rotate(18 64 48)" fill="#052e16" />
            <circle cx="34" cy="44" r="2.8" fill="#ffffff" />
            <circle cx="62" cy="44" r="2.8" fill="#ffffff" />
            <path d="M43 68 Q50 74 57 68" fill="none" stroke="#052e16" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        </g>
      );

    case 'supernova_pop':
      return (
        <g>
          <g className="stk-bolt-pulse">
            <polygon points="50,8 59,36 88,24 68,48 92,62 62,64 70,92 48,70 28,90 36,62 8,58 32,44 16,20 42,35" fill="#fde047" stroke="#9a3412" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="50" cy="50" r="14" fill="#fff7ed" stroke="#f97316" strokeWidth="3" />
          </g>
          <text x="50" y="55" textAnchor="middle" fill="#dc2626" fontSize="11" fontWeight="900">BOOM</text>
        </g>
      );

    case 'saturn_ring':
      return (
        <g>
          <defs>
            <radialGradient id={g('planet')} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fed7aa" />
              <stop offset="60%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#9a3412" />
            </radialGradient>
          </defs>
          <g className="stk-ghost-float">
            <ellipse cx="50" cy="50" rx="42" ry="12" fill="none" stroke="#e879f9" strokeWidth="6" transform="rotate(-18 50 50)" opacity="0.65" />
            <circle cx="50" cy="50" r="24" fill={u('planet')} stroke="#431407" strokeWidth="3" />
            <path d="M29 44 Q50 52 71 42" fill="none" stroke="#fef08a" strokeWidth="3" opacity="0.6" />
            <ellipse cx="50" cy="50" rx="42" ry="12" fill="none" stroke="#38bdf8" strokeWidth="4" strokeDasharray="60 120" transform="rotate(-18 50 50)" />
          </g>
        </g>
      );

    case 'astro_wave':
      return (
        <g>
          <g className="stk-body-bounce">
            <rect x="26" y="24" width="48" height="44" rx="20" fill="#f8fafc" stroke="#1e293b" strokeWidth="3" />
            <rect x="33" y="34" width="34" height="22" rx="10" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
            <path d="M38 40 Q46 36 52 39" fill="none" stroke="#7dd3fc" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="76" cy="18" r="5" fill="#9cfc33" stroke="#1e293b" strokeWidth="2" />
            <line x1="68" y1="28" x2="75" y2="21" stroke="#475569" strokeWidth="2.5" />
            <rect x="34" y="68" width="32" height="16" rx="6" fill="#cbd5e1" stroke="#1e293b" strokeWidth="2.8" />
          </g>
          <g className="stk-hand-wave" style={{ transformOrigin: '82px 70px' }}>
            <circle cx="82" cy="56" r="8" fill="#f8fafc" stroke="#1e293b" strokeWidth="2.5" />
          </g>
        </g>
      );

    case 'black_hole':
      return (
        <g>
          <g className="stk-sun-spin" style={{ transformOrigin: '50px 50px' }}>
            <ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke="#f97316" strokeWidth="6" />
            <ellipse cx="50" cy="50" rx="32" ry="28" fill="none" stroke="#a855f7" strokeWidth="4" strokeDasharray="24 12" />
          </g>
          <circle cx="50" cy="50" r="18" fill="#020617" stroke="#fde047" strokeWidth="3" />
          <circle className="stk-blink" cx="50" cy="50" r="6" fill="#1e1b4b" />
        </g>
      );

    default:
      return null;
  }
}

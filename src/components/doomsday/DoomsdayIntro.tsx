import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Snowflake } from 'lucide-react';
import { DoomsdayTitleLogo } from './DoomsdayTitleLogo';
import holidayIntroBackdrop from '@/assets/images/holiday_intro_backdrop_1798103007666.jpg';

interface DoomsdayIntroProps {
  onEnter: () => void;
  disableAnimations?: boolean;
}

function getNextNewYearCountdown() {
  const now = new Date();
  const targetYear = now.getFullYear() + 1;
  const target = new Date(targetYear, 0, 1, 0, 0, 0).getTime();
  const diff = Math.max(0, target - now.getTime());
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1_000);
  return { targetYear, days, hours, minutes, seconds };
}

export function DoomsdayIntro({ onEnter, disableAnimations = false }: DoomsdayIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [exiting, setExiting] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [countdown, setCountdown] = useState(() => getNextNewYearCountdown());

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getNextNewYearCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (disableAnimations) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    let animId = 0;

    const particles = Array.from({ length: 72 }, (_, idx) => {
      const isGoldSpark = idx % 5 === 0;
      const isForeground = idx % 7 === 0;
      return {
        x: Math.random(),
        y: Math.random(),
        r: isForeground ? 2.2 + Math.random() * 1.8 : 0.9 + Math.random() * 1.6,
        vy: isGoldSpark
          ? -(0.00025 + Math.random() * 0.00035)
          : 0.00045 + Math.random() * 0.00065,
        vx: (Math.random() - 0.5) * 0.00028,
        alpha: isForeground ? 0.5 + Math.random() * 0.35 : 0.25 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        isGoldSpark,
      };
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const render = (time: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(time * 0.001 + p.phase) * 0.00018;
        if (p.vy > 0 && p.y > 1.03) {
          p.y = -0.02;
          p.x = Math.random();
        } else if (p.vy < 0 && p.y < -0.03) {
          p.y = 1.02;
          p.x = Math.random();
        }
        const px = p.x * w;
        const py = p.y * h;
        const twinkle = 0.65 + 0.35 * Math.sin(time * 0.003 + p.phase);
        ctx.fillStyle = p.isGoldSpark
          ? `rgba(246, 211, 101, ${p.alpha * twinkle})`
          : `rgba(241, 248, 255, ${p.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [disableAnimations]);

  const triggerEnter = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => onEnter(), disableAnimations ? 50 : 480);
  };

  return (
    <div
      data-testid="holiday-intro"
      className={`fixed inset-0 z-[250] overflow-hidden bg-[#04110b] transition-opacity duration-500 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Winter Courtyard Backdrop */}
      <div className="w-full h-full relative overflow-hidden">
        {!imgError ? (
          <img
            src={holidayIntroBackdrop}
            alt="Doomsday Christmas and New Year winter courtyard backdrop"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center select-none"
          />
        ) : (
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(ellipse 80% 60% at 50% 25%, rgba(16, 185, 129, 0.25), transparent 60%), radial-gradient(ellipse 65% 50% at 80% 20%, rgba(246, 211, 101, 0.22), transparent 55%), linear-gradient(180deg, #061b12 0%, #091318 60%, #15080f 100%)',
            }}
          />
        )}
      </div>

      {/* Soft obsidian vignette for contrast */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(8, 28, 19, 0.08) 30%, rgba(4, 14, 10, 0.56) 76%, rgba(3, 10, 7, 0.86) 100%)',
        }}
      />

      {/* Falling Snow & Champagne Gold Sparks */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Bottom Scrim */}
      <div
        className="absolute inset-x-0 bottom-0 h-72 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(4, 14, 10, 0.96) 0%, rgba(6, 18, 14, 0.62) 55%, transparent 100%)',
        }}
      />

      {/* Content */}
      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 md:p-14 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="flex flex-col items-start gap-3">
          <DoomsdayTitleLogo />
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold uppercase tracking-[0.28em] text-[#fef3c7]/90">
            <Snowflake className="w-3.5 h-3.5 text-[#f6d365]" />
            <span>Doomsday</span>
            <span className="text-[#f6d365]">·</span>
            <span>Christmas</span>
            <span className="text-[#f6d365]">·</span>
            <span>New Year {countdown.targetYear}</span>
          </div>

          <div className="flex items-center gap-4 pt-1 text-[#eef5ec] tabular-nums">
            {[
              { label: 'Days', value: String(countdown.days).padStart(2, '0') },
              { label: 'Hrs', value: String(countdown.hours).padStart(2, '0') },
              { label: 'Min', value: String(countdown.minutes).padStart(2, '0') },
              { label: 'Sec', value: String(countdown.seconds).padStart(2, '0') },
            ].map((part) => (
              <div key={part.label} className="flex flex-col">
                <span className="text-xl sm:text-2xl font-black text-[#f6d365] leading-none">
                  {part.value}
                </span>
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#a7f3d0]/80 mt-1">
                  {part.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={triggerEnter}
          className="px-8 py-4 rounded-2xl font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer bg-gradient-to-r from-[#0e4e34] via-[#157347] to-[#b88628] hover:brightness-110 text-[#fffbeb] border border-[#f6d365]/45 shadow-[0_14px_34px_rgba(0,0,0,0.65)] transition-all"
        >
          <span>Enter Holiday Edition</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}

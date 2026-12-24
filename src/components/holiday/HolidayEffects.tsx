import { useEffect, useRef } from 'react';
import { Snowflake } from 'lucide-react';

/**
 * Ambient snowfall canvas overlay for the Doomsday Christmas New Year update.
 * Uses requestAnimationFrame with DPR scaling and respects prefers-reduced-motion.
 */
export function SnowfallOverlay({ disabled = false }: { disabled?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (disabled) return;
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const flakes = Array.from({ length: 64 }, (_, i) => {
      const isSpark = i % 9 === 0;
      return {
        x: Math.random(),
        y: Math.random(),
        r: isSpark ? 1.5 + Math.random() * 1.4 : 0.9 + Math.random() * 2.1,
        vy: isSpark ? 0.00028 + Math.random() * 0.0003 : 0.00035 + Math.random() * 0.0006,
        vx: (Math.random() - 0.5) * 0.00022,
        drift: Math.random() * Math.PI * 2,
        alpha: isSpark ? 0.35 + Math.random() * 0.3 : 0.18 + Math.random() * 0.42,
        isSpark,
      };
    });

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(time * 0.0008 + f.drift) * 0.00018;
        if (f.y > 1.03) {
          f.y = -0.03;
          f.x = Math.random();
        }
        if (f.x < -0.03) f.x = 1.03;
        if (f.x > 1.03) f.x = -0.03;

        const px = f.x * width;
        const py = f.y * height;
        const twinkle = f.isSpark
          ? 0.55 + 0.45 * Math.sin(time * 0.004 + f.drift)
          : 1;
        ctx.fillStyle = f.isSpark
          ? `rgba(246, 211, 101, ${f.alpha * twinkle})`
          : `rgba(238, 248, 255, ${f.alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [disabled]);

  if (disabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[15]"
    />
  );
}

/**
 * Brief golden starlight & snowburst shimmer triggered when sending a message.
 */
export function HolidayLightsBurst({ onComplete }: { onComplete: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      onComplete();
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onComplete();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const originX = width * (0.42 + Math.random() * 0.16);
    const originY = height * 0.84;
    const palette = ['#f6d365', '#fef3c7', '#6ee7b7', '#fda4af'];
    const particles = Array.from({ length: 28 }, (_, i) => {
      const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const speed = 2.6 + Math.random() * 4.8;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.6 + Math.random() * 2.4,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 38 + Math.random() * 18,
      };
    });

    let frame = 0;
    let animId = 0;
    const duration = 56;

    const tick = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.life += 1;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.1;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (frame < duration) {
        animId = requestAnimationFrame(tick);
      } else {
        onComplete();
      }
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [onComplete]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[180]"
    />
  );
}

/**
 * Multi-burst midnight New Year fireworks canvas (replaces Doom Eye Beams).
 */
export function MidnightFireworksBurst({ onComplete }: { onComplete: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      onComplete();
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onComplete();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    type Spark = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      color: string;
      alpha: number;
      decay: number;
    };

    const sparks: Spark[] = [];
    const palettes = [
      ['#f6d365', '#fef08a', '#fbbf24'],
      ['#fb7185', '#fda4af', '#f6d365'],
      ['#34d399', '#a7f3d0', '#fef3c7'],
      ['#7dd3fc', '#e0f2fe', '#f6d365'],
    ];

    const spawnBurst = (cx: number, cy: number, colors: string[], count = 42) => {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 2.0 + Math.random() * 5.2;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 1.5 + Math.random() * 2.2,
          color: colors[i % colors.length],
          alpha: 1,
          decay: 0.012 + Math.random() * 0.012,
        });
      }
    };

    spawnBurst(width * 0.28, height * 0.28, palettes[0], 46);
    const t1 = window.setTimeout(() => spawnBurst(width * 0.72, height * 0.24, palettes[1], 48), 180);
    const t2 = window.setTimeout(() => spawnBurst(width * 0.5, height * 0.36, palettes[2], 54), 380);
    const t3 = window.setTimeout(() => spawnBurst(width * 0.36, height * 0.44, palettes[3], 38), 580);

    let animId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.982;
        s.vy = s.vy * 0.982 + 0.065;
        s.alpha -= s.decay;
        if (s.alpha <= 0.02) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (now - startTime < 2200 || sparks.length > 0) {
        animId = requestAnimationFrame(tick);
      } else {
        onComplete();
      }
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onComplete]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[190]"
    />
  );
}

/**
 * Festive gold, crimson & emerald ribbon confetti sweep.
 */
export function GiftDropRibbonBurst({ onComplete }: { onComplete: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      onComplete();
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onComplete();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#f6d365', '#e11d48', '#10b981', '#fef3c7', '#fbbf24'];
    const pieces = Array.from({ length: 56 }, (_, i) => ({
      x: Math.random() * width,
      y: -20 - Math.random() * height * 0.25,
      vx: (Math.random() - 0.5) * 2.6,
      vy: 3.4 + Math.random() * 4.2,
      w: 6 + Math.random() * 6,
      h: 3 + Math.random() * 4,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.2,
      color: colors[i % colors.length],
    }));

    let animId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);
      const fade = elapsed > 1200 ? Math.max(0, 1 - (elapsed - 1200) / 500) : 1;
      ctx.globalAlpha = fade;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (elapsed < 1700) {
        animId = requestAnimationFrame(tick);
      } else {
        onComplete();
      }
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [onComplete]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[185]"
    />
  );
}

/**
 * Brief frosted snowflake sweep transition on room/hub switch.
 */
export function SnowflakeRoomTransition({
  roomName,
  onComplete,
}: {
  roomName: string;
  onComplete: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => onComplete(), 520);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[170] pointer-events-none flex items-center justify-center bg-[#04110b]/45 backdrop-blur-[2px] animate-in fade-in duration-150"
    >
      <div className="flex flex-col items-center gap-2 px-6 py-4 rounded-2xl bg-[#071811]/85 border border-[#f6d365]/35 shadow-2xl">
        <Snowflake className="w-7 h-7 text-[#f6d365] animate-spin" style={{ animationDuration: '2.6s' }} />
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#fef3c7]">
          {roomName}
        </span>
      </div>
    </div>
  );
}

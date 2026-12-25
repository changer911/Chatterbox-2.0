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

/**
 * Generates an offscreen sprite canvas containing a realistic 6-pointed
 * crystalline snowflake (three distinct natural crystal morphologies).
 */
function createSnowflakeSprite(variant: 0 | 1 | 2, sizePx = 64): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = sizePx;
  c.height = sizePx;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = sizePx / 2;
  const cy = sizePx / 2;
  const r = sizePx * 0.36;

  // Soft translucent ice halo behind the crystal
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.32);
  halo.addColorStop(0, 'rgba(235, 248, 255, 0.55)');
  halo.addColorStop(0.42, 'rgba(195, 232, 255, 0.20)');
  halo.addColorStop(1, 'rgba(180, 224, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawArm = () => {
    if (variant === 0) {
      // Classic Stellar Dendrite: primary arm + chevron branches + secondary barbs
      ctx.strokeStyle = 'rgba(246, 252, 255, 0.96)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.stroke();

      const tiers = [
        { y: -r * 0.38, len: r * 0.32, lw: 1.5, sub: true },
        { y: -r * 0.64, len: r * 0.26, lw: 1.3, sub: true },
        { y: -r * 0.85, len: r * 0.14, lw: 1.1, sub: false },
      ];
      for (const t of tiers) {
        for (const side of [-1, 1]) {
          ctx.strokeStyle = 'rgba(232, 246, 255, 0.92)';
          ctx.lineWidth = t.lw;
          const bx = side * t.len * 0.866;
          const by = t.y - t.len * 0.5;
          ctx.beginPath();
          ctx.moveTo(0, t.y);
          ctx.lineTo(bx, by);
          ctx.stroke();

          if (t.sub) {
            const mx = bx * 0.55;
            const my = t.y + (by - t.y) * 0.55;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(mx, my);
            ctx.lineTo(mx + side * t.len * 0.26, my - t.len * 0.24);
            ctx.moveTo(mx, my);
            ctx.lineTo(mx - side * t.len * 0.08, my - t.len * 0.28);
            ctx.stroke();
          }
        }
      }
      // Sparkling crystal tip
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.beginPath();
      ctx.arc(0, -r, 1.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (variant === 1) {
      // Feathered Fern Dendrite: delicate lace-like angled needles
      ctx.strokeStyle = 'rgba(240, 250, 255, 0.95)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r * 1.04);
      ctx.stroke();

      for (let i = 1; i <= 5; i++) {
        const frac = 0.22 + i * 0.145;
        const y = -r * frac;
        const len = r * (0.34 - Math.abs(frac - 0.52) * 0.42);
        ctx.lineWidth = Math.max(0.75, 1.35 - i * 0.12);
        ctx.strokeStyle = 'rgba(218, 240, 255, 0.88)';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(side * len * 0.85, y - len * 0.52);
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(0, -r * 1.04, 1.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Sectored Hexagonal Plate: crisp faceted inner crystal + forked tips
      ctx.strokeStyle = 'rgba(245, 252, 255, 0.95)';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r * 0.96);
      ctx.stroke();

      // Diamond plate near tip
      ctx.fillStyle = 'rgba(212, 240, 255, 0.52)';
      ctx.strokeStyle = 'rgba(250, 254, 255, 0.92)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96);
      ctx.lineTo(r * 0.15, -r * 0.72);
      ctx.lineTo(0, -r * 0.52);
      ctx.lineTo(-r * 0.15, -r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Side chevron spurs
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.34);
        ctx.lineTo(side * r * 0.24, -r * 0.46);
        ctx.stroke();
      }
    }
  };

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    drawArm();
    ctx.restore();
  }

  // Faceted hexagonal center core
  ctx.fillStyle = 'rgba(235, 249, 255, 0.75)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  const coreR = variant === 2 ? r * 0.26 : r * 0.14;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const px = Math.cos(a) * coreR;
    const py = Math.sin(a) * coreR;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  return c;
}

interface TrailSnowflake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  age: number;
  life: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  sprite: 0 | 1 | 2 | -1; // -1 = tiny shimmering ice mote
  baseAlpha: number;
}

/**
 * Realistic 6-pointed dendritic snowflake cursor trail for the Christmas update.
 * Uses pre-rendered DPR-scaled crystal sprites with falling gravity, lateral sway,
 * tumbling rotation, and ice shimmer. Respects prefers-reduced-motion and touch devices.
 */
export function ChristmasSnowflakeTrail({ disabled = false }: { disabled?: boolean }) {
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

    const sprites: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] = [
      createSnowflakeSprite(0, 64),
      createSnowflakeSprite(1, 64),
      createSnowflakeSprite(2, 64),
    ];

    let width = window.innerWidth;
    let height = window.innerHeight;
    let animId = 0;
    let lastFrame = performance.now();
    let lastSpawnX = -999;
    let lastSpawnY = -999;
    let lastMoveTime = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    const flakes: TrailSnowflake[] = [];
    const MAX_FLAKES = 92;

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

    const spawn = (x: number, y: number, vxBase: number, vyBase: number, isMote = false) => {
      if (flakes.length >= MAX_FLAKES) flakes.shift();
      const spread = isMote ? 14 : 10;
      const variant = (Math.floor(Math.random() * 3) as 0 | 1 | 2);
      flakes.push({
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread,
        vx: vxBase * 0.08 + (Math.random() - 0.5) * 24,
        vy: vyBase * 0.04 + 14 + Math.random() * 26,
        size: isMote ? 1.4 + Math.random() * 1.9 : 13 + Math.random() * 16,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 1.85,
        age: 0,
        life: isMote ? 0.65 + Math.random() * 0.55 : 1.25 + Math.random() * 1.05,
        phase: Math.random() * Math.PI * 2,
        swayAmp: isMote ? 8 + Math.random() * 10 : 14 + Math.random() * 22,
        swayFreq: 2.0 + Math.random() * 2.2,
        sprite: isMote ? -1 : variant,
        baseAlpha: isMote ? 0.65 + Math.random() * 0.3 : 0.72 + Math.random() * 0.25,
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;
      ctx.clearRect(0, 0, width, height);

      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        f.age += dt;
        if (f.age >= f.life) {
          flakes.splice(i, 1);
          continue;
        }
        const progress = f.age / f.life;
        // Gentle air resistance + realistic fluttering drift
        f.vx *= Math.pow(0.28, dt);
        f.vy += 18 * dt;
        f.x += (f.vx + Math.sin(f.age * f.swayFreq + f.phase) * f.swayAmp) * dt;
        f.y += f.vy * dt;
        f.rot += f.vRot * dt;

        // Smooth fade-in and crystalline shimmer fade-out
        const fadeIn = Math.min(1, progress * 7);
        const fadeOut = 1 - Math.pow(progress, 1.45);
        const twinkle = 0.8 + 0.2 * Math.sin(f.age * 9.5 + f.phase);
        const alpha = f.baseAlpha * fadeIn * fadeOut * twinkle;
        if (alpha <= 0.01) continue;

        if (f.sprite === -1) {
          ctx.fillStyle = `rgba(232, 248, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const drawSize = f.size * (0.94 - progress * 0.24);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.drawImage(sprites[f.sprite], -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
        }
      }

      if (flakes.length > 0) {
        animId = requestAnimationFrame(tick);
      } else {
        animId = 0;
      }
    };

    const ensureLoop = () => {
      if (!animId) {
        lastFrame = performance.now();
        animId = requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      const dtMove = Math.max(0.016, (now - (lastMoveTime || now - 16)) / 1000);
      const vx = lastMoveTime ? (e.clientX - lastPointerX) / dtMove : 0;
      const vy = lastMoveTime ? (e.clientY - lastPointerY) / dtMove : 0;
      lastMoveTime = now;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      const dist = Math.hypot(e.clientX - lastSpawnX, e.clientY - lastSpawnY);
      if (dist >= 14) {
        lastSpawnX = e.clientX;
        lastSpawnY = e.clientY;
        // Place crystal slightly trailing behind the sweater collar/body
        spawn(e.clientX + 12, e.clientY + 12, vx, vy, false);
        if (dist >= 28 || Math.random() < 0.55) {
          spawn(e.clientX + 14, e.clientY + 14, vx, vy, true);
        }
        ensureLoop();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      for (let i = 0; i < 4; i++) {
        spawn(e.clientX + 8, e.clientY + 8, (Math.random() - 0.5) * 240, -140 - Math.random() * 120, i >= 2);
      }
      ensureLoop();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    return () => {
      if (animId) cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [disabled]);

  if (disabled) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="christmas-snowflake-trail"
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[140]"
    />
  );
}


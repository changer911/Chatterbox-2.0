import { useEffect, useRef } from 'react';

interface ChristmasTreeGrowAnimationProps {
  onComplete: () => void;
}

interface NeedleFrond {
  t: number; // 0..1 along branch
  len: number;
  angleOffset: number;
  tone: number; // 0..4 shade bucket
  width: number;
  droopBias: number;
  tipSpread: number;
}

interface SnowTuft {
  t: number; // 0.14..0.98 along branch
  rx: number;
  ry: number;
  offsetY: number;
  alpha: number;
  rot: number;
  hasCrest: boolean;
}

interface BranchBough {
  tierIdx: number;
  side: -1 | 1 | 0; // left, right, or front-fill
  yRatio: number; // 0 = base, 1 = crown
  startAt: number; // normalized growth start 0..1
  len: number;
  droop: number;
  angle: number;
  seed: number;
  needles: NeedleFrond[];
  snowTufts: SnowTuft[];
}

interface TierCore {
  yRatio: number;
  yBase: number;
  halfW: number;
  height: number;
  startAt: number;
  scallops: number[];
}

interface Bauble {
  x: number;
  y: number;
  r: number;
  tierAt: number;
  colorCore: string;
  colorMid: string;
  colorRim: string;
  bounce: string;
  glossy: boolean;
  swayPhase: number;
}

interface FairyLight {
  x: number;
  y: number;
  tierAt: number;
  color: string;
  glowRgba: string;
  phase: number;
  speed: number;
  size: number;
}

interface GarlandStrand {
  tierAt: number;
  pts: Array<{ x: number; y: number }>;
  beads: Array<{ x: number; y: number; r: number; twinklePhase: number }>;
}

interface AmbientFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vRot: number;
  phase: number;
  crystal: boolean;
  alpha: number;
}

interface SnowBurst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
  kind: 'snow' | 'gold';
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawTinyCrystal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.5);
    ctx.lineTo(-r * 0.28, -r * 0.72);
    ctx.moveTo(0, -r * 0.5);
    ctx.lineTo(r * 0.28, -r * 0.72);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBethlehemStar(ctx: CanvasRenderingContext2D, r: number, glow: number) {
  // Multi-stop radiant atmospheric halo
  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 5.2);
  halo.addColorStop(0, `rgba(255, 252, 218, ${0.98 * glow})`);
  halo.addColorStop(0.18, `rgba(255, 224, 118, ${0.6 * glow})`);
  halo.addColorStop(0.45, `rgba(255, 192, 68, ${0.2 * glow})`);
  halo.addColorStop(0.75, `rgba(255, 175, 50, ${0.06 * glow})`);
  halo.addColorStop(1, 'rgba(255, 175, 50, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 5.2, 0, Math.PI * 2);
  ctx.fill();

  // Delicate anamorphic cross lens-flare rays
  ctx.save();
  ctx.globalAlpha *= glow * 0.78;
  const hFlare = ctx.createLinearGradient(-r * 3.8, 0, r * 3.8, 0);
  hFlare.addColorStop(0, 'rgba(255,244,184,0)');
  hFlare.addColorStop(0.46, 'rgba(255,246,204,0.45)');
  hFlare.addColorStop(0.5, 'rgba(255,253,238,0.95)');
  hFlare.addColorStop(0.54, 'rgba(255,246,204,0.45)');
  hFlare.addColorStop(1, 'rgba(255,244,184,0)');
  ctx.fillStyle = hFlare;
  ctx.fillRect(-r * 3.8, -1.5, r * 7.6, 3.0);

  const vFlare = ctx.createLinearGradient(0, -r * 3.4, 0, r * 3.4);
  vFlare.addColorStop(0, 'rgba(255,244,184,0)');
  vFlare.addColorStop(0.46, 'rgba(255,246,204,0.42)');
  vFlare.addColorStop(0.5, 'rgba(255,253,238,0.92)');
  vFlare.addColorStop(0.54, 'rgba(255,246,204,0.42)');
  vFlare.addColorStop(1, 'rgba(255,244,184,0)');
  ctx.fillStyle = vFlare;
  ctx.fillRect(-1.4, -r * 3.4, 2.8, r * 6.8);
  ctx.restore();

  // Faceted metallic 8-point golden star body with alternating light/shadow facets
  for (let i = 0; i < 8; i++) {
    const isMajor = i % 2 === 0;
    const rad = isMajor ? r * 1.28 : r * 0.78;
    const aCenter = (i * Math.PI) / 4 - Math.PI / 2;
    const aLeft = aCenter - Math.PI / 8;
    const aRight = aCenter + Math.PI / 8;
    const innerR = r * 0.28;

    // Bright facet
    ctx.fillStyle = isMajor ? '#fff3a8' : '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(aCenter) * rad, Math.sin(aCenter) * rad);
    ctx.lineTo(Math.cos(aLeft) * innerR, Math.sin(aLeft) * innerR);
    ctx.closePath();
    ctx.fill();

    // Shaded bevel facet
    ctx.fillStyle = isMajor ? '#d99109' : '#b45309';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(aCenter) * rad, Math.sin(aCenter) * rad);
    ctx.lineTo(Math.cos(aRight) * innerR, Math.sin(aRight) * innerR);
    ctx.closePath();
    ctx.fill();
  }

  // White-hot jewel center
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.36);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.55, '#fffbeb');
  core.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Full-viewport realistic evergreen Fraser fir Christmas tree growing out of deep moonlit snow,
 * triggered when an image message is deleted.
 */
export function ChristmasTreeGrowAnimation({ onComplete }: ChristmasTreeGrowAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (typeof window === 'undefined') {
      onCompleteRef.current();
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onCompleteRef.current();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      onCompleteRef.current();
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onCompleteRef.current();
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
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

    const rng = mulberry32(20261225);

    const TREE_HEIGHT = 368;
    const BASE_RADIUS = 138;
    const TIERS = 15;

    // 1. Dark inner evergreen canopy masses behind each tier so there are zero bald gaps
    const tierCores: TierCore[] = [];
    for (let t = 0; t < TIERS; t++) {
      const yRatio = t / (TIERS - 1);
      const yBase = -20 - yRatio * (TREE_HEIGHT - 30);
      const halfW = BASE_RADIUS * Math.pow(1 - yRatio * 0.88, 0.92) * (0.94 + rng() * 0.12);
      const h = (48 - yRatio * 18) * (0.9 + rng() * 0.22);
      const startAt = 0.04 + yRatio * 0.50;
      const scallops: number[] = [];
      for (let s = 0; s < 9; s++) {
        scallops.push(0.76 + rng() * 0.32);
      }
      tierCores.push({ yRatio, yBase, halfW, height: h, startAt, scallops });
    }

    // 2. Procedurally generate lush tiered spruce boughs with dense needle sprays & organic snow tufts
    const boughs: BranchBough[] = [];
    for (let t = 0; t < TIERS; t++) {
      const yRatio = t / (TIERS - 1);
      const tierWidth = BASE_RADIUS * Math.pow(1 - yRatio * 0.88, 0.9) * (0.94 + rng() * 0.14);
      const count = t === TIERS - 1 ? 3 : t > 11 ? 4 : 6;
      const startAt = 0.04 + yRatio * 0.50;

      for (let b = 0; b < count; b++) {
        let side: -1 | 1 | 0 = 0;
        let lenMult = 1;
        let angle = 0;
        if (b === 0) {
          side = -1;
          angle = Math.PI - (0.24 + (1 - yRatio) * 0.16 + (rng() - 0.5) * 0.12);
        } else if (b === 1) {
          side = 1;
          angle = 0.24 + (1 - yRatio) * 0.16 + (rng() - 0.5) * 0.12;
        } else if (b === 2) {
          side = -1;
          lenMult = 0.74 + rng() * 0.16;
          angle = Math.PI - (0.06 + (rng() - 0.5) * 0.18);
        } else if (b === 3) {
          side = 1;
          lenMult = 0.74 + rng() * 0.16;
          angle = 0.06 + (rng() - 0.5) * 0.18;
        } else {
          side = 0;
          lenMult = 0.48 + rng() * 0.22;
          angle = Math.PI * 0.5 + (b === 4 ? -0.32 : 0.32) + (rng() - 0.5) * 0.18;
        }

        const len = tierWidth * lenMult;
        const needleCount = Math.max(20, Math.floor(len * 0.78));
        const needles: NeedleFrond[] = [];
        for (let k = 0; k < needleCount; k++) {
          const nt = k / needleCount;
          needles.push({
            t: nt,
            len: (11 + (1 - nt) * 18) * (0.64 + (1 - yRatio) * 0.46) * (0.82 + rng() * 0.42),
            angleOffset: (rng() - 0.5) * 1.15 + (side === 0 ? (rng() - 0.5) * 0.7 : 0.38 * side),
            tone: Math.floor(rng() * 5),
            width: 1.55 + rng() * 1.35,
            droopBias: 3 + rng() * 6,
            tipSpread: 0.2 + rng() * 0.22,
          });
        }

        // Organic broken snow tufts clinging along upper/outer needle tips (NOT solid white tubes)
        const snowTufts: SnowTuft[] = [];
        const tuftCount = side === 0 ? Math.max(2, Math.floor(len / 24)) : Math.max(3, Math.floor(len / 20));
        for (let s = 0; s < tuftCount; s++) {
          // Leave occasional natural green gaps
          if (rng() < 0.24) continue;
          const baseT = 0.18 + (s / Math.max(1, tuftCount - 1)) * 0.74;
          const jitterT = Math.min(0.96, Math.max(0.14, baseT + (rng() - 0.5) * 0.1));
          const sizeFactor = (1 - yRatio * 0.42) * (0.72 + rng() * 0.55);
          snowTufts.push({
            t: jitterT,
            rx: (6.5 + rng() * 6.5) * sizeFactor,
            ry: (2.6 + rng() * 2.2) * sizeFactor,
            offsetY: -2.5 - rng() * 2.8,
            alpha: 0.58 + rng() * 0.34,
            rot: (rng() - 0.5) * 0.38,
            hasCrest: rng() < 0.78,
          });
        }

        boughs.push({
          tierIdx: t,
          side,
          yRatio,
          startAt: startAt + (side === 0 ? 0.02 : 0),
          len,
          droop: (1 - yRatio) * 26 + 7 + rng() * 7,
          angle,
          seed: rng() * 100,
          needles,
          snowTufts,
        });
      }
    }

    // 3. Draped golden bead garland spiraling gracefully across completed tiers
    const garlands: GarlandStrand[] = [];
    for (let g = 0; g < 5; g++) {
      const y0 = -44 - g * 62;
      const y1 = y0 - 22;
      const r0 = BASE_RADIUS * Math.pow(1 - (Math.abs(y0) / TREE_HEIGHT) * 0.86, 0.92) * 0.9;
      const r1 = BASE_RADIUS * Math.pow(1 - (Math.abs(y1) / TREE_HEIGHT) * 0.86, 0.92) * 0.88;
      const pts: Array<{ x: number; y: number }> = [];
      const beads: Array<{ x: number; y: number; r: number; twinklePhase: number }> = [];
      const steps = 18;
      for (let i = 0; i <= steps; i++) {
        const s = i / steps;
        const dir = g % 2 === 0 ? 1 : -1;
        const gx = dir * (-r0 + s * (r0 + r1));
        const sag = Math.sin(s * Math.PI) * (17 - g * 2.1);
        const gy = y0 + s * (y1 - y0) + sag;
        pts.push({ x: gx, y: gy });
        if (i % 1 === 0) {
          beads.push({
            x: gx,
            y: gy,
            r: 1.55 + (i % 3 === 0 ? 0.9 : 0.25),
            twinklePhase: rng() * Math.PI * 2,
          });
        }
      }
      garlands.push({
        tierAt: 0.22 + g * 0.11,
        pts,
        beads,
      });
    }

    // 4. Hand-blown glossy glass & velvet ornaments
    const baublePalette = [
      { core: '#ffc2c7', mid: '#c81e2c', rim: '#4f070e', bounce: 'rgba(255,140,140,0.45)', glossy: true }, // ruby glass
      { core: '#fca5a5', mid: '#991b1b', rim: '#3f0a0a', bounce: 'rgba(255,195,120,0.28)', glossy: false }, // crimson velvet
      { core: '#fff7c2', mid: '#eab308', rim: '#713f12', bounce: 'rgba(255,244,178,0.5)', glossy: true }, // burnished gold
      { core: '#f8fafc', mid: '#94a3b8', rim: '#334155', bounce: 'rgba(226,232,240,0.48)', glossy: true }, // frosted silver
      { core: '#bae6fd', mid: '#0284c7', rim: '#082f49', bounce: 'rgba(186,230,253,0.45)', glossy: true }, // sapphire ice
    ];
    const baubles: Bauble[] = [];
    for (let t = 1; t < TIERS - 2; t++) {
      const yRatio = t / (TIERS - 1);
      const yBase = -22 - yRatio * (TREE_HEIGHT - 36);
      const rowRad = BASE_RADIUS * Math.pow(1 - yRatio * 0.87, 0.92) * 0.78;
      const num = Math.max(1, Math.round(3.3 - yRatio * 2.3));
      for (let j = 0; j < num; j++) {
        const frac = num === 1 ? 0.5 : j / (num - 1);
        const x = -rowRad + frac * rowRad * 2 + (rng() - 0.5) * 14;
        const pal = baublePalette[Math.floor(rng() * baublePalette.length)];
        baubles.push({
          x,
          y: yBase + 6 + (rng() - 0.5) * 10,
          r: 5.8 + (1 - yRatio) * 3.8,
          tierAt: 0.16 + yRatio * 0.48,
          colorCore: pal.core,
          colorMid: pal.mid,
          colorRim: pal.rim,
          bounce: pal.bounce,
          glossy: pal.glossy,
          swayPhase: rng() * Math.PI * 2,
        });
      }
    }

    // 5. Warm incandescent twinkling fairy lights with rich needle-bounce halos
    const lightPalette = [
      { color: '#fff3b8', glow: 'rgba(255, 210, 96,' },
      { color: '#ffd980', glow: 'rgba(255, 174, 58,' },
      { color: '#ffe4a0', glow: 'rgba(255, 196, 86,' },
      { color: '#ff968a', glow: 'rgba(255, 76, 68,' },
      { color: '#e0f2fe', glow: 'rgba(186, 230, 253,' },
      { color: '#a7f3d0', glow: 'rgba(74, 222, 128,' },
    ];
    const lights: FairyLight[] = [];
    garlands.forEach((g, gi) => {
      g.pts.forEach((p, pi) => {
        if (pi % 2 === 1 && pi < g.pts.length - 1) {
          const lp = lightPalette[(gi + pi) % lightPalette.length];
          lights.push({
            x: p.x + (rng() - 0.5) * 4,
            y: p.y + 1.5,
            tierAt: g.tierAt + 0.03,
            color: lp.color,
            glowRgba: lp.glow,
            phase: rng() * Math.PI * 2,
            speed: 3.8 + rng() * 4.5,
            size: 2.3 + rng() * 0.7,
          });
        }
      });
    });
    for (let i = 0; i < 28; i++) {
      const yr = 0.06 + rng() * 0.84;
      const maxX = BASE_RADIUS * Math.pow(1 - yr * 0.86, 0.92) * 0.88;
      const lp = lightPalette[Math.floor(rng() * lightPalette.length)];
      lights.push({
        x: (rng() * 2 - 1) * maxX,
        y: -22 - yr * (TREE_HEIGHT - 36),
        tierAt: 0.16 + yr * 0.48,
        color: lp.color,
        glowRgba: lp.glow,
        phase: rng() * Math.PI * 2,
        speed: 4.2 + rng() * 4.4,
        size: 2.1 + rng() * 0.8,
      });
    }

    // 6. Drifting ambient winter snowflakes
    const ambientFlakes: AmbientFlake[] = [];
    for (let i = 0; i < 62; i++) {
      ambientFlakes.push({
        x: rng() * width,
        y: rng() * height,
        vx: (rng() - 0.5) * 24,
        vy: 16 + rng() * 40,
        r: i % 3 === 0 ? 3.8 + rng() * 4.2 : 1.3 + rng() * 2.4,
        rot: rng() * Math.PI * 2,
        vRot: (rng() - 0.5) * 1.9,
        phase: rng() * Math.PI * 2,
        crystal: i % 3 === 0,
        alpha: 0.42 + rng() * 0.48,
      });
    }

    const bursts: SnowBurst[] = [];
    let baseBurstDone = false;
    let starBurstDone = false;

    const DURATION = 4800;
    const GROW_MS = 2100;
    const startTime = performance.now();
    let lastTime = startTime;
    let animId = 0;

    // Rich deep evergreen palette from interior AO shadow to sunlit blue-spruce edge
    const pineTones = ['#04180d', '#082916', '#104024', '#1d5c36', '#33764f'];

    const draw = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const u = Math.min(1, elapsed / DURATION);

      ctx.clearRect(0, 0, width, height);

      // Smooth fade in/out envelope
      const fadeIn = Math.min(1, elapsed / 240);
      const fadeOut = u > 0.84 ? Math.max(0, 1 - (u - 0.84) / 0.16) : 1;
      const masterAlpha = fadeIn * fadeOut;

      // Normalized growth progress (0 -> 1 over 0..2100ms, leaving 2.1s..4.05s at full lush bloom)
      const growU = Math.min(1, elapsed / GROW_MS);
      const starGrow = Math.min(1, Math.max(0, (growU - 0.68) / 0.3));
      const starEase = 1 - Math.pow(1 - starGrow, 3);

      // Compute highest active foliage height so the trunk NEVER pokes baldly above the boughs
      let maxActiveY = 18;
      let highestCrownRatio = 0;
      for (const tc of tierCores) {
        const tp = Math.min(1, Math.max(0, (growU - tc.startAt) / 0.24));
        if (tp > 0.02) {
          const te = 1 - Math.pow(1 - tp, 2.5);
          const curY = Math.abs(tc.yBase) + tc.height * 0.42 * te;
          if (curY > maxActiveY) maxActiveY = curY;
          if (tc.yRatio > highestCrownRatio) highestCrownRatio = tc.yRatio;
        }
      }
      const trunkDisplayH = Math.min(TREE_HEIGHT - 10, maxActiveY);
      const trunkScale = Math.min(1, trunkDisplayH / (TREE_HEIGHT * 0.8));

      const scale = Math.min(1.12, Math.max(0.62, Math.min(width / 760, height / 620)));
      const groundX = width / 2;
      const groundY = height * 0.79;

      // 1. Soft moonlit wintry atmosphere backdrop
      const veil = ctx.createRadialGradient(
        groundX,
        groundY - 190 * scale,
        30,
        groundX,
        groundY - 140 * scale,
        Math.max(width, height) * 0.76,
      );
      veil.addColorStop(0, `rgba(14, 42, 32, ${0.42 * masterAlpha})`);
      veil.addColorStop(0.5, `rgba(5, 16, 15, ${0.68 * masterAlpha})`);
      veil.addColorStop(1, `rgba(2, 7, 10, ${0.84 * masterAlpha})`);
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, width, height);

      // Trigger base powdery snow explosion when sapling breaks out of snowdrift
      if (!baseBurstDone && elapsed >= 100) {
        baseBurstDone = true;
        for (let k = 0; k < 34; k++) {
          const ang = -Math.PI + rng() * Math.PI;
          const spd = 45 + rng() * 125;
          bursts.push({
            x: groundX + (rng() - 0.5) * 44 * scale,
            y: groundY - 4 * scale,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.85 - 24,
            r: (2.0 + rng() * 4.2) * scale,
            age: 0,
            life: 0.9 + rng() * 0.7,
            kind: k % 4 === 0 ? 'gold' : 'snow',
          });
        }
      }

      // Trigger golden stardust burst when Bethlehem star ignites on top
      if (!starBurstDone && starGrow > 0.22) {
        starBurstDone = true;
        for (let k = 0; k < 30; k++) {
          const ang = rng() * Math.PI * 2;
          const spd = 28 + rng() * 105;
          bursts.push({
            x: groundX,
            y: groundY - (TREE_HEIGHT + 12) * scale,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: (1.6 + rng() * 3.0) * scale,
            age: 0,
            life: 0.95 + rng() * 0.65,
            kind: 'gold',
          });
        }
      }

      // Rising golden growth sparkles while tree ascends
      if (growU < 0.96 && Math.random() < 0.5) {
        bursts.push({
          x: groundX + (rng() * 2 - 1) * BASE_RADIUS * 0.82 * scale,
          y: groundY - rng() * trunkDisplayH * scale,
          vx: (rng() - 0.5) * 20,
          vy: -30 - rng() * 44,
          r: (1.3 + rng() * 2.2) * scale,
          age: 0,
          life: 0.7 + rng() * 0.45,
          kind: 'gold',
        });
      }

      ctx.save();
      ctx.translate(groundX, groundY);
      ctx.scale(scale, scale);
      ctx.globalAlpha = masterAlpha;

      // Helper to paint an unclipped elliptical radial gradient (never clipped by mismatched rx/ry)
      const fillEllipticalGlow = (
        cx: number,
        cy: number,
        rx: number,
        ry: number,
        stops: Array<[number, string]>,
      ) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        for (const [off, col] of stops) g.addColorStop(off, col);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      // 2. Seamless full-width undulating moonlit snow horizon ground (fills naturally past edges)
      const snowTopY = 2;
      const snowMaxX = Math.max(width / scale, 700);
      const snowHorizonGrad = ctx.createLinearGradient(0, snowTopY - 38, 0, snowTopY + 185);
      snowHorizonGrad.addColorStop(0, 'rgba(136, 178, 214, 0)');
      snowHorizonGrad.addColorStop(0.24, 'rgba(164, 200, 232, 0.44)');
      snowHorizonGrad.addColorStop(0.42, 'rgba(218, 235, 250, 0.9)');
      snowHorizonGrad.addColorStop(0.7, 'rgba(202, 224, 245, 0.96)');
      snowHorizonGrad.addColorStop(1, 'rgba(156, 188, 220, 0.98)');
      ctx.fillStyle = snowHorizonGrad;
      ctx.beginPath();
      ctx.moveTo(-snowMaxX, snowTopY + 240);
      ctx.lineTo(-snowMaxX, snowTopY + 18);
      ctx.bezierCurveTo(
        -snowMaxX * 0.55,
        snowTopY - 26,
        -190,
        snowTopY - 30,
        0,
        snowTopY - 14,
      );
      ctx.bezierCurveTo(
        190,
        snowTopY - 2,
        snowMaxX * 0.55,
        snowTopY - 32,
        snowMaxX,
        snowTopY + 10,
      );
      ctx.lineTo(snowMaxX, snowTopY + 240);
      ctx.closePath();
      ctx.fill();

      // Soft unclipped moonlit snow swell around the tree base
      fillEllipticalGlow(0, 12, 340, 70, [
        [0, 'rgba(242, 248, 255, 0.88)'],
        [0.45, 'rgba(210, 230, 248, 0.48)'],
        [0.78, 'rgba(168, 202, 234, 0.14)'],
        [1, 'rgba(168, 202, 234, 0)'],
      ]);

      // Subtle cool-blue valley shadow contouring the undulating back slope
      fillEllipticalGlow(-260, 20, 240, 32, [
        [0, 'rgba(126, 162, 198, 0.28)'],
        [1, 'rgba(126, 162, 198, 0)'],
      ]);
      fillEllipticalGlow(270, 18, 250, 30, [
        [0, 'rgba(126, 162, 198, 0.24)'],
        [1, 'rgba(126, 162, 198, 0)'],
      ]);

      // Cast contact shadow anchored cleanly into the snow beneath lowest boughs
      const shW = 36 + trunkScale * 150;
      fillEllipticalGlow(0, -1, shW, 24, [
        [0, `rgba(10, 26, 48, ${0.52 + trunkScale * 0.2})`],
        [0.5, `rgba(18, 42, 70, ${0.28 + trunkScale * 0.12})`],
        [0.82, `rgba(26, 56, 88, ${0.08 + trunkScale * 0.04})`],
        [1, 'rgba(26, 56, 88, 0)'],
      ]);

      // Warm golden reflection pool cast onto surrounding snow by the fairy lights
      fillEllipticalGlow(0, 6, 250, 52, [
        [0, `rgba(255, 214, 122, ${0.32 * growU})`],
        [0.42, `rgba(255, 192, 86, ${0.14 * growU})`],
        [0.75, `rgba(110, 188, 146, ${0.06 * growU})`],
        [1, 'rgba(10, 30, 20, 0)'],
      ]);

      // 3. Tapered gnarled pine bark trunk tucked strictly inside active foliage height
      const trunkBaseW = 14 * (0.45 + trunkScale * 0.55);
      const trunkTopW = Math.max(1.2, 4.5 * (1 - highestCrownRatio * 0.72));
      const trunkGrad = ctx.createLinearGradient(-trunkBaseW, 0, trunkBaseW, 0);
      trunkGrad.addColorStop(0, '#1a0e07');
      trunkGrad.addColorStop(0.35, '#4c2c18');
      trunkGrad.addColorStop(0.68, '#301b0e');
      trunkGrad.addColorStop(1, '#140b05');
      ctx.fillStyle = trunkGrad;
      ctx.beginPath();
      ctx.moveTo(-trunkBaseW, 8);
      ctx.lineTo(-trunkTopW, -trunkDisplayH);
      ctx.lineTo(trunkTopW, -trunkDisplayH);
      ctx.lineTo(trunkBaseW, 8);
      ctx.closePath();
      ctx.fill();

      // Bark highlight texture lines
      ctx.strokeStyle = 'rgba(138, 92, 58, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.lineTo(-1.5, -Math.min(48, trunkDisplayH * 0.35));
      ctx.stroke();

      // 4. Dense layered dark-emerald inner evergreen foliage core so no bald gaps show through
      for (const tc of tierCores) {
        const tp = Math.min(1, Math.max(0, (growU - tc.startAt) / 0.24));
        if (tp <= 0.01) continue;
        const te = 1 - Math.pow(1 - tp, 2.6);
        const w = tc.halfW * te;
        const h = tc.height * te;
        const yBot = tc.yBase + 16 * te;
        const yTop = tc.yBase - h;

        const coreGrad = ctx.createLinearGradient(0, yTop, 0, yBot);
        coreGrad.addColorStop(0, '#0f3820');
        coreGrad.addColorStop(0.55, '#072213');
        coreGrad.addColorStop(1, '#03120a');
        ctx.fillStyle = coreGrad;

        ctx.beginPath();
        ctx.moveTo(0, yTop);
        ctx.quadraticCurveTo(w * 0.42, yTop + h * 0.48, w * 0.92, yBot - 2);
        // Scalloped organic lower bough skirt
        const segs = tc.scallops.length - 1;
        for (let i = segs; i >= 0; i--) {
          const frac = i / segs;
          const sx = -w * 0.92 + frac * w * 1.84;
          const sag = Math.sin(frac * Math.PI) * 14 * te * tc.scallops[i];
          const midX = sx + ((w * 1.84) / segs) * 0.5;
          if (i < segs) {
            ctx.quadraticCurveTo(midX, yBot + sag + 8 * te, sx, yBot + sag * 0.45);
          }
        }
        ctx.quadraticCurveTo(-w * 0.42, yTop + h * 0.48, 0, yTop);
        ctx.closePath();
        ctx.fill();
      }

      // 5. Soft unclipped atmospheric warm glow radiating from the decorated spruce
      if (growU > 0.24) {
        const innerGlowA = Math.min(1, (growU - 0.24) / 0.5) * 0.22;
        fillEllipticalGlow(0, -TREE_HEIGHT * 0.44, 210, 260, [
          [0, `rgba(255, 206, 108, ${innerGlowA})`],
          [0.45, `rgba(255, 174, 72, ${innerGlowA * 0.42})`],
          [0.78, `rgba(255, 160, 62, ${innerGlowA * 0.1})`],
          [1, 'rgba(255, 160, 62, 0)'],
        ]);
      }

      // 6. Layered realistic evergreen spruce boughs with dense needle sprays & organic snow tufts
      const drawBough = (b: BranchBough, frontPass: boolean) => {
        if ((b.side === 0) !== frontPass) return;
        const bp = Math.min(1, Math.max(0, (growU - b.startAt) / 0.24));
        if (bp <= 0.005) return;
        const be = 1 - Math.pow(1 - bp, 2.7);
        const yBase = -22 - b.yRatio * (TREE_HEIGHT - 32);
        const sway = Math.sin(now * 0.002 + b.seed) * 0.018 * (1 - b.yRatio * 0.5);
        const curLen = b.len * be;
        const curDroop = b.droop * be;

        const dirX = Math.cos(b.angle + sway);
        const dirY = Math.sin(b.angle + sway) * 0.22;
        const endX = dirX * curLen;
        const endY = yBase + dirY * curLen + curDroop;
        const ctrlX = dirX * curLen * 0.5;
        const ctrlY = yBase + curDroop * 0.18;

        // Subtle woody branch stem
        ctx.strokeStyle = '#1f1209';
        ctx.lineWidth = (2.8 - b.yRatio * 1.5) * be;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, yBase);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        // Dense individual conifer needle sprays + fine secondary fork tips
        for (const nd of b.needles) {
          if (nd.t > be + 0.04) continue;
          const nt = nd.t;
          const inv = 1 - nt;
          const px = 2 * inv * nt * ctrlX + nt * nt * endX;
          const py = inv * inv * yBase + 2 * inv * nt * ctrlY + nt * nt * endY;
          const baseAng =
            (b.side === -1 ? Math.PI : b.side === 1 ? 0 : Math.PI * 0.5) + nd.angleOffset;
          const nLen = nd.len * Math.min(1, (be - nd.t * 0.45) * 1.65);

          ctx.strokeStyle = pineTones[nd.tone];
          ctx.lineWidth = nd.width;
          const tipX = px + Math.cos(baseAng) * nLen;
          const tipY = py + Math.sin(baseAng) * nLen * 0.8 + nd.droopBias * 0.45;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();

          // Feathery needle sub-sprig on thicker lower/outer fronds
          if (nd.tone >= 2 && nLen > 12) {
            ctx.strokeStyle = nd.tone === 4 ? '#3f845c' : pineTones[nd.tone];
            ctx.lineWidth = nd.width * 0.68;
            const sLen = nLen * 0.52;
            ctx.beginPath();
            ctx.moveTo(px + (tipX - px) * 0.35, py + (tipY - py) * 0.35);
            ctx.lineTo(
              px + Math.cos(baseAng + nd.tipSpread) * (nLen * 0.92),
              py + Math.sin(baseAng + nd.tipSpread) * (nLen * 0.72) + nd.droopBias * 0.4,
            );
            ctx.moveTo(px + (tipX - px) * 0.42, py + (tipY - py) * 0.42);
            ctx.lineTo(
              px + Math.cos(baseAng - nd.tipSpread) * (sLen + nLen * 0.42),
              py + Math.sin(baseAng - nd.tipSpread) * (sLen + nLen * 0.3) + nd.droopBias * 0.3,
            );
            ctx.stroke();
          }
        }

        // Organic broken snow tufts clinging gently to upper needle tips (rich spruce shows between tufts)
        const snowFade = Math.min(1, Math.max(0, (bp - 0.32) / 0.62));
        if (snowFade > 0.05) {
          for (const tf of b.snowTufts) {
            if (tf.t > be + 0.02) continue;
            const nt = tf.t;
            const inv = 1 - nt;
            const sx = 2 * inv * nt * ctrlX + nt * nt * endX;
            const sy = inv * inv * yBase + 2 * inv * nt * ctrlY + nt * nt * endY + tf.offsetY;
            const szScale = Math.min(1, (be - tf.t * 0.5) * 2.0);
            const rx = tf.rx * szScale;
            const ry = tf.ry * szScale;
            if (rx < 1.2) continue;

            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(tf.rot);

            // Soft cool blue underside snow shadow
            ctx.fillStyle = `rgba(176, 208, 236, ${0.56 * tf.alpha * snowFade})`;
            ctx.beginPath();
            ctx.ellipse(0, 1.2, rx * 1.05, ry * 0.92, 0, 0, Math.PI * 2);
            ctx.fill();

            // Powdery feathered white tuft body
            const sGrad = ctx.createRadialGradient(-rx * 0.15, -ry * 0.25, 0.5, 0, 0, rx);
            sGrad.addColorStop(0, `rgba(255, 255, 255, ${0.9 * tf.alpha * snowFade})`);
            sGrad.addColorStop(0.65, `rgba(226, 240, 254, ${0.72 * tf.alpha * snowFade})`);
            sGrad.addColorStop(1, 'rgba(204, 228, 248, 0)');
            ctx.fillStyle = sGrad;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();

            // Occasional crisp sparkling snow cap crest
            if (tf.hasCrest) {
              ctx.fillStyle = `rgba(255, 255, 255, ${0.84 * tf.alpha * snowFade})`;
              ctx.beginPath();
              ctx.ellipse(-rx * 0.12, -ry * 0.35, rx * 0.52, ry * 0.45, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
      };

      boughs.forEach((b) => drawBough(b, false));
      boughs.forEach((b) => drawBough(b, true));

      // Feathery apex leader shoot holding the Bethlehem star (visible only once upper tiers arrive)
      const apexP = Math.min(1, Math.max(0, (growU - 0.58) / 0.22));
      if (apexP > 0.02) {
        const apexH = 26 * apexP;
        ctx.strokeStyle = '#1b5130';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, -TREE_HEIGHT + 18);
        ctx.lineTo(0, -TREE_HEIGHT - apexH + 18);
        ctx.stroke();

        for (let k = 0; k < 10; k++) {
          const ky = -TREE_HEIGHT + 16 - (k / 9) * apexH;
          const kl = (1 - k / 11) * 14 * apexP;
          ctx.strokeStyle = k % 2 === 0 ? '#184b2c' : '#2e6f49';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, ky);
          ctx.lineTo(-kl, ky - 5);
          ctx.moveTo(0, ky);
          ctx.lineTo(kl, ky - 5);
          ctx.stroke();
        }
      }

      // 7. Draped gilded bead garland spiraling gracefully across completed tiers
      garlands.forEach((g) => {
        const gp = Math.min(1, Math.max(0, (growU - g.tierAt) / 0.22));
        if (gp <= 0.02) return;
        const maxIdx = Math.floor(gp * (g.pts.length - 1));

        // Subtle shadow cord underneath
        ctx.strokeStyle = `rgba(38, 22, 4, ${0.42 * gp})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let i = 0; i <= maxIdx; i++) {
          const p = g.pts[i];
          if (i === 0) ctx.moveTo(p.x, p.y + 1.8);
          else ctx.lineTo(p.x, p.y + 1.8);
        }
        ctx.stroke();

        // Warm metallic gold strand
        ctx.strokeStyle = `rgba(224, 178, 66, ${0.86 * gp})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= maxIdx; i++) {
          const p = g.pts[i];
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        // Shimmering individual gold beads
        for (let i = 0; i <= maxIdx; i++) {
          const bd = g.beads[i];
          const glint = 0.72 + 0.28 * Math.sin(now * 0.004 + bd.twinklePhase);
          ctx.fillStyle = glint > 0.9 ? '#fffbeb' : '#facc15';
          ctx.beginPath();
          ctx.arc(bd.x, bd.y, bd.r, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // 8. Glossy spherical hand-blown glass & velvet baubles
      baubles.forEach((bb) => {
        const bp = Math.min(1, Math.max(0, (growU - bb.tierAt) / 0.16));
        if (bp <= 0.02) return;
        const popS = bp < 0.7 ? (bp / 0.7) * 1.15 : 1.15 - ((bp - 0.7) / 0.3) * 0.15;
        const sway = Math.sin(now * 0.0028 + bb.swayPhase) * 0.05;

        ctx.save();
        ctx.translate(bb.x, bb.y);
        ctx.rotate(sway);
        ctx.scale(popS, popS);

        // Soft cast shadow onto spruce needles behind ornament
        ctx.fillStyle = 'rgba(2, 12, 6, 0.45)';
        ctx.beginPath();
        ctx.arc(1.2, 1.8, bb.r * 1.04, 0, Math.PI * 2);
        ctx.fill();

        // Little gold crown hanger cap & wire loop
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(0, -bb.r - 3.6, 1.6, Math.PI * 0.7, Math.PI * 2.3);
        ctx.stroke();
        ctx.fillStyle = '#eab308';
        ctx.fillRect(-1.9, -bb.r - 2.3, 3.8, 3.0);

        // 3D radial sphere shading
        const bGrad = ctx.createRadialGradient(-bb.r * 0.32, -bb.r * 0.32, 0.8, 0, 0, bb.r);
        bGrad.addColorStop(0, bb.colorCore);
        bGrad.addColorStop(bb.glossy ? 0.48 : 0.62, bb.colorMid);
        bGrad.addColorStop(1, bb.colorRim);
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(0, 0, bb.r, 0, Math.PI * 2);
        ctx.fill();

        // Warm lower rim bounce light from nearby fairy bulbs
        ctx.strokeStyle = bb.bounce;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(0, 0, bb.r * 0.88, 0.25, Math.PI - 0.25);
        ctx.stroke();

        // Crisp curved reflection glint on glass ornaments
        if (bb.glossy) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
          ctx.beginPath();
          ctx.ellipse(-bb.r * 0.32, -bb.r * 0.32, bb.r * 0.25, bb.r * 0.14, -0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // 9. Individually twinkling warm incandescent fairy lights with volumetric glow halos
      lights.forEach((lt) => {
        const lp = Math.min(1, Math.max(0, (growU - lt.tierAt) / 0.16));
        if (lp <= 0.02) return;
        const twinkle = 0.64 + 0.36 * Math.sin(now * 0.001 * lt.speed + lt.phase);
        const alpha = lp * twinkle;

        const lg = ctx.createRadialGradient(lt.x, lt.y, 0.4, lt.x, lt.y, 20);
        lg.addColorStop(0, `${lt.glowRgba}${0.88 * alpha})`);
        lg.addColorStop(0.32, `${lt.glowRgba}${0.34 * alpha})`);
        lg.addColorStop(0.68, `${lt.glowRgba}${0.08 * alpha})`);
        lg.addColorStop(1, `${lt.glowRgba}0)`);
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lt.x, lt.y, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = lt.color;
        ctx.beginPath();
        ctx.arc(lt.x, lt.y, lt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(lt.x - 0.5, lt.y - 0.5, lt.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      });

      // 10. Illuminated faceted Golden Bethlehem Star crowning the apex
      if (starGrow > 0.01) {
        const sPop =
          starGrow < 0.6
            ? (starGrow / 0.6) * 1.24
            : 1.24 - ((starGrow - 0.6) / 0.4) * 0.24;
        const pulse = 0.92 + 0.08 * Math.sin(now * 0.0068);
        ctx.save();
        ctx.translate(0, -TREE_HEIGHT - 12);
        ctx.scale(sPop * pulse, sPop * pulse);
        drawBethlehemStar(ctx, 21, starEase);
        ctx.restore();
      }

      // 11. Foreground seamless feathered powdery snowdrifts gently hugging the tree base
      fillEllipticalGlow(-115, 24, 230, 42, [
        [0, 'rgba(255, 255, 255, 0.86)'],
        [0.45, 'rgba(222, 238, 252, 0.48)'],
        [0.8, 'rgba(190, 218, 242, 0.12)'],
        [1, 'rgba(190, 218, 242, 0)'],
      ]);

      fillEllipticalGlow(115, 26, 228, 40, [
        [0, 'rgba(255, 255, 255, 0.84)'],
        [0.45, 'rgba(222, 238, 252, 0.46)'],
        [0.8, 'rgba(190, 218, 242, 0.12)'],
        [1, 'rgba(190, 218, 242, 0)'],
      ]);

      // Soft fresh snow collar catching warm fairy light right in front of the trunk base
      fillEllipticalGlow(0, 12, 130, 28, [
        [0, 'rgba(255, 252, 242, 0.9)'],
        [0.42, 'rgba(236, 245, 255, 0.54)'],
        [0.78, 'rgba(206, 228, 248, 0.14)'],
        [1, 'rgba(206, 228, 248, 0)'],
      ]);

      ctx.restore(); // end tree local frame

      // 12. Powdery snow burst & rising golden growth sparkles (world space)
      for (let i = bursts.length - 1; i >= 0; i--) {
        const pt = bursts[i];
        pt.age += dt;
        if (pt.age >= pt.life) {
          bursts.splice(i, 1);
          continue;
        }
        const pr = pt.age / pt.life;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === 'snow') pt.vy += 120 * dt;
        const a = (1 - Math.pow(pr, 1.3)) * masterAlpha;
        ctx.fillStyle =
          pt.kind === 'gold'
            ? `rgba(255, 226, 132, ${a})`
            : `rgba(240, 249, 255, ${a * 0.9})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * (1 - pr * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      // 13. Drifting ambient winter snowflakes & crystals
      for (const fl of ambientFlakes) {
        fl.x += (fl.vx + Math.sin(now * 0.001 + fl.phase) * 14) * dt;
        fl.y += fl.vy * dt;
        fl.rot += fl.vRot * dt;
        if (fl.y > height + 12) {
          fl.y = -12;
          fl.x = rng() * width;
        }
        ctx.save();
        ctx.translate(fl.x, fl.y);
        ctx.rotate(fl.rot);
        if (fl.crystal) {
          ctx.strokeStyle = `rgba(235, 248, 255, ${fl.alpha * masterAlpha})`;
          ctx.lineWidth = 1.05;
          drawTinyCrystal(ctx, fl.r);
        } else {
          ctx.fillStyle = `rgba(242, 250, 255, ${fl.alpha * masterAlpha})`;
          ctx.beginPath();
          ctx.arc(0, 0, fl.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (elapsed < DURATION) {
        animId = requestAnimationFrame(draw);
      } else {
        onCompleteRef.current();
      }
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="christmas-tree-grow"
      aria-label="Christmas tree growing from snow"
      className="fixed inset-0 w-full h-full pointer-events-none z-[195]"
    />
  );
}

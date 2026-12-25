import { useEffect, useRef } from 'react';

interface SantaHoHoTransitionProps {
  roomName: string;
  soundEnabled?: boolean;
  onComplete: () => void;
}

interface FrostPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  age: number;
  life: number;
  kind: 'gold' | 'snow';
}

interface HoWord {
  text: string;
  startMs: number;
  anchorAngle: number;
  anchorDist: number;
  driftX: number;
  driftY: number;
}

function drawStar4(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.28;
    const a = (i * Math.PI) / 4;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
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

/**
 * Draws a sculpted, painterly upper-body Santa Claus with animated belly laugh,
 * waving mitten, bouncing beard, fluttering hat pom-pom, and warm/cool rim lighting.
 */
function drawSantaPortrait(
  ctx: CanvasRenderingContext2D,
  laughBounce: number,
  mouthOpen: number,
  eyeSquint: number,
  waveAngle: number,
  hatLag: number,
): { mouthX: number; mouthY: number } {
  const bellyY = laughBounce * 9;
  const shoulderY = laughBounce * 7;
  const headTilt = laughBounce * 0.09;
  const headY = -88 + laughBounce * 11;

  // --- Soft ambient hearth glow directly behind Santa ---
  const backGlow = ctx.createRadialGradient(0, -25, 25, 0, -25, 210);
  backGlow.addColorStop(0, 'rgba(255, 210, 128, 0.36)');
  backGlow.addColorStop(0.45, 'rgba(220, 62, 54, 0.16)');
  backGlow.addColorStop(1, 'rgba(10, 22, 18, 0)');
  ctx.fillStyle = backGlow;
  ctx.beginPath();
  ctx.arc(0, -25, 210, 0, Math.PI * 2);
  ctx.fill();

  // --- Santa's Waving Right Arm (viewer's left, tucked naturally behind shoulder) ---
  ctx.save();
  ctx.translate(-86, 4 + shoulderY);
  ctx.rotate(-0.56 + waveAngle);

  // Coat sleeve
  const leftSleeveGrad = ctx.createLinearGradient(-32, -92, 22, 18);
  leftSleeveGrad.addColorStop(0, '#d62332');
  leftSleeveGrad.addColorStop(0.65, '#9d1421');
  leftSleeveGrad.addColorStop(1, '#5e0a12');
  ctx.fillStyle = leftSleeveGrad;
  ctx.beginPath();
  ctx.moveTo(18, -14);
  ctx.bezierCurveTo(-14, -30, -36, -54, -34, -92);
  ctx.lineTo(-4, -96);
  ctx.bezierCurveTo(2, -60, 22, -38, 40, -10);
  ctx.closePath();
  ctx.fill();

  // Subtle moonlight rim on outer arm
  ctx.strokeStyle = 'rgba(205, 232, 255, 0.42)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-34, -92);
  ctx.bezierCurveTo(-38, -56, -18, -32, 12, -16);
  ctx.stroke();

  // Plush white faux-fur cuff
  const cuffGrad = ctx.createLinearGradient(-42, -108, 4, -84);
  cuffGrad.addColorStop(0, '#eef3f8');
  cuffGrad.addColorStop(0.55, '#ffffff');
  cuffGrad.addColorStop(1, '#d8d4ce');
  ctx.fillStyle = cuffGrad;
  ctx.beginPath();
  ctx.ellipse(-19, -95, 21, 10.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  // Soft cuff bumps
  for (let i = -14; i <= 14; i += 7) {
    ctx.beginPath();
    ctx.arc(-19 + i, -96 + (i % 2) * 1.4, 7.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crimson velvet waving mitten with thumb
  const mittenGrad = ctx.createRadialGradient(-24, -124, 4, -18, -118, 22);
  mittenGrad.addColorStop(0, '#e5313e');
  mittenGrad.addColorStop(0.65, '#a81421');
  mittenGrad.addColorStop(1, '#680811');
  ctx.fillStyle = mittenGrad;
  ctx.beginPath();
  ctx.ellipse(-20, -120, 15.5, 20, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-3, -114, 7.5, 11, 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Broad Torso & Jolly Belly ---
  ctx.save();
  ctx.translate(0, bellyY);

  const coatGrad = ctx.createLinearGradient(-118, -42, 118, 128);
  coatGrad.addColorStop(0, '#a31623');
  coatGrad.addColorStop(0.32, '#cf202f');
  coatGrad.addColorStop(0.68, '#b01624');
  coatGrad.addColorStop(1, '#600810');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-108, 130);
  ctx.bezierCurveTo(-124, 62, -118, -14, -76, -42);
  ctx.bezierCurveTo(-40, -64, 40, -64, 76, -42);
  ctx.bezierCurveTo(118, -14, 124, 62, 108, 130);
  ctx.closePath();
  ctx.fill();

  // Warm golden hearthside rim highlight (right shoulder)
  ctx.strokeStyle = 'rgba(255, 220, 152, 0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(76, -42);
  ctx.bezierCurveTo(115, -14, 122, 54, 109, 118);
  ctx.stroke();

  // Cool moonlit rim highlight (left shoulder)
  ctx.strokeStyle = 'rgba(205, 232, 255, 0.36)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-76, -42);
  ctx.bezierCurveTo(-115, -14, -122, 54, -109, 118);
  ctx.stroke();

  // Center white plush fur coat placket
  const furVert = ctx.createLinearGradient(-18, 0, 18, 0);
  furVert.addColorStop(0, '#d9d5ce');
  furVert.addColorStop(0.5, '#ffffff');
  furVert.addColorStop(1, '#e0dcd5');
  ctx.fillStyle = furVert;
  ctx.beginPath();
  ctx.roundRect(-16, -44, 32, 174, 14);
  ctx.fill();

  // Soft velvet belly fold shadow above belt
  ctx.strokeStyle = 'rgba(60, 4, 10, 0.38)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-84, 34);
  ctx.quadraticCurveTo(0, 56, 84, 34);
  ctx.stroke();

  // Glossy black leather belt
  const beltGrad = ctx.createLinearGradient(0, 42, 0, 74);
  beltGrad.addColorStop(0, '#2e2725');
  beltGrad.addColorStop(0.5, '#120f0e');
  beltGrad.addColorStop(1, '#080606');
  ctx.fillStyle = beltGrad;
  ctx.beginPath();
  ctx.moveTo(-112, 48);
  ctx.quadraticCurveTo(0, 72, 112, 48);
  ctx.lineTo(114, 72);
  ctx.quadraticCurveTo(0, 96, -114, 72);
  ctx.closePath();
  ctx.fill();

  // Specular highlight strip along belt
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-98, 53);
  ctx.quadraticCurveTo(0, 75, 98, 53);
  ctx.stroke();

  // Gleaming beveled brass belt buckle
  const buckleGrad = ctx.createLinearGradient(-26, 48, 26, 88);
  buckleGrad.addColorStop(0, '#fff2b2');
  buckleGrad.addColorStop(0.42, '#e2b23c');
  buckleGrad.addColorStop(0.75, '#f6d365');
  buckleGrad.addColorStop(1, '#9c7118');
  ctx.fillStyle = buckleGrad;
  ctx.beginPath();
  ctx.roundRect(-27, 46, 54, 42, 8);
  ctx.fill();
  ctx.fillStyle = '#15100f';
  ctx.beginPath();
  ctx.roundRect(-16, 56, 32, 22, 4);
  ctx.fill();
  // Buckle prong
  ctx.strokeStyle = '#f6d365';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-18, 67);
  ctx.lineTo(2, 67);
  ctx.stroke();

  // Left arm resting jovially on Santa's laughing belly (viewer's right)
  const rightArmGrad = ctx.createLinearGradient(72, -16, 128, 72);
  rightArmGrad.addColorStop(0, '#d1202e');
  rightArmGrad.addColorStop(1, '#750c16');
  ctx.fillStyle = rightArmGrad;
  ctx.beginPath();
  ctx.moveTo(86, -24);
  ctx.bezierCurveTo(126, 4, 128, 56, 86, 86);
  ctx.lineTo(64, 58);
  ctx.bezierCurveTo(88, 38, 86, 12, 70, -6);
  ctx.closePath();
  ctx.fill();

  // Fur cuff & mitten resting on belt edge
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(68, 71, 12, 19, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9d1421';
  ctx.beginPath();
  ctx.ellipse(49, 76, 16, 12, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Plush white faux-fur collar mantle across shoulders
  const collarGrad = ctx.createLinearGradient(0, -58, 0, -14);
  collarGrad.addColorStop(0, '#ffffff');
  collarGrad.addColorStop(0.75, '#f2efe9');
  collarGrad.addColorStop(1, '#d1ccc4');
  ctx.fillStyle = collarGrad;
  ctx.beginPath();
  ctx.ellipse(0, -39, 86, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = -66; i <= 66; i += 16.5) {
    ctx.beginPath();
    ctx.arc(i, -34 + Math.cos(i * 0.04) * 8, 12.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore(); // end torso

  // --- Sculpted Laughing Head, Beard, Hat & Twinkling Eyes ---
  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(headTilt);

  // Flowing velvet Santa hat drooping off to the right with dynamic pom-pom lag
  const hatGrad = ctx.createLinearGradient(-46, -110, 82, 12);
  hatGrad.addColorStop(0, '#d92634');
  hatGrad.addColorStop(0.55, '#a81421');
  hatGrad.addColorStop(1, '#680811');
  ctx.fillStyle = hatGrad;
  ctx.beginPath();
  ctx.moveTo(-48, -28);
  ctx.bezierCurveTo(-48, -88, 6, -114, 54, -76 + hatLag * 14);
  ctx.bezierCurveTo(78, -56, 86, -24 + hatLag * 20, 84, -8 + hatLag * 26);
  ctx.bezierCurveTo(64, -22 + hatLag * 14, 48, -42, 42, -28);
  ctx.closePath();
  ctx.fill();

  // Warm rim along top curve of hat
  ctx.strokeStyle = 'rgba(255, 220, 152, 0.35)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-26, -78);
  ctx.bezierCurveTo(8, -104, 48, -86, 68, -54 + hatLag * 14);
  ctx.stroke();

  // Fluffy pom-pom
  const pomGrad = ctx.createRadialGradient(84, -6 + hatLag * 28, 3, 86, -2 + hatLag * 28, 18);
  pomGrad.addColorStop(0, '#ffffff');
  pomGrad.addColorStop(0.72, '#efeae2');
  pomGrad.addColorStop(1, '#c9c3ba');
  ctx.fillStyle = pomGrad;
  ctx.beginPath();
  ctx.arc(85, -2 + hatLag * 28, 16, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted warm rosy face
  const faceGrad = ctx.createRadialGradient(8, -6, 10, 0, 0, 56);
  faceGrad.addColorStop(0, '#fbd6bc');
  faceGrad.addColorStop(0.68, '#edb897');
  faceGrad.addColorStop(1, '#c98866');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(0, -2, 44, 46, 0, 0, Math.PI * 2);
  ctx.fill();

  // Plump rosy cheeks glowing with laughter
  const cheekL = ctx.createRadialGradient(-23, 6, 2, -23, 6, 18);
  cheekL.addColorStop(0, 'rgba(229, 83, 83, 0.56)');
  cheekL.addColorStop(1, 'rgba(229, 83, 83, 0)');
  ctx.fillStyle = cheekL;
  ctx.beginPath();
  ctx.arc(-23, 6, 18, 0, Math.PI * 2);
  ctx.fill();
  const cheekR = ctx.createRadialGradient(23, 6, 2, 23, 6, 18);
  cheekR.addColorStop(0, 'rgba(229, 83, 83, 0.56)');
  cheekR.addColorStop(1, 'rgba(229, 83, 83, 0)');
  ctx.fillStyle = cheekR;
  ctx.beginPath();
  ctx.arc(23, 6, 18, 0, Math.PI * 2);
  ctx.fill();

  // White fluffy hat brim across forehead
  const brimGrad = ctx.createLinearGradient(0, -48, 0, -18);
  brimGrad.addColorStop(0, '#ffffff');
  brimGrad.addColorStop(0.7, '#f2eee7');
  brimGrad.addColorStop(1, '#d3cec6');
  ctx.fillStyle = brimGrad;
  ctx.beginPath();
  ctx.ellipse(0, -33, 52, 16.5, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = -40; i <= 40; i += 13) {
    ctx.beginPath();
    ctx.arc(i, -32 + (Math.abs(i) / 40) * 4, 9.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive twinkling eyes (squinting joyfully into arcs during "HO!")
  const drawEye = (ex: number) => {
    ctx.save();
    ctx.translate(ex, -8);
    if (eyeSquint > 0.35) {
      ctx.strokeStyle = '#241812';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 3.5, 7.5, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#1b314a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 5.6 * (1 - eyeSquint * 0.45), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(1.8, -1.8, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawEye(-16);
  drawEye(16);

  // Joyfully arched fluffy white eyebrows
  ctx.fillStyle = '#f9f7f2';
  ctx.beginPath();
  ctx.ellipse(-17, -20 - laughBounce * 2, 10.5, 4.4, -0.22, 0, Math.PI * 2);
  ctx.ellipse(17, -20 - laughBounce * 2, 10.5, 4.4, 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Multi-layered lush sculpted white beard with underside shadow
  const beardShadow = ctx.createLinearGradient(0, 8, 0, 112);
  beardShadow.addColorStop(0, '#f4f0e8');
  beardShadow.addColorStop(0.55, '#ffffff');
  beardShadow.addColorStop(1, '#cfc8be');
  ctx.fillStyle = beardShadow;
  ctx.beginPath();
  ctx.moveTo(-45, 0);
  ctx.bezierCurveTo(-56, 36, -42, 82, 0, 108 + mouthOpen * 6);
  ctx.bezierCurveTo(42, 82, 56, 36, 45, 0);
  ctx.bezierCurveTo(32, 24, -32, 24, -45, 0);
  ctx.closePath();
  ctx.fill();

  // Layered curling beard locks for organic richness
  ctx.fillStyle = '#fcfbf8';
  const locks = [
    { x: -30, y: 38, rx: 14, ry: 20, rot: -0.25 },
    { x: 30, y: 38, rx: 14, ry: 20, rot: 0.25 },
    { x: -18, y: 66, rx: 13, ry: 18, rot: -0.14 },
    { x: 18, y: 66, rx: 13, ry: 18, rot: 0.14 },
    { x: 0, y: 78 + mouthOpen * 4, rx: 16, ry: 22, rot: 0 },
  ];
  for (const lk of locks) {
    ctx.save();
    ctx.translate(lk.x, lk.y);
    ctx.rotate(lk.rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, lk.rx, lk.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Open laughing mouth ("HO! HO! HO!") with crisp dark depth
  const mouthH = 6 + mouthOpen * 16;
  ctx.fillStyle = '#3f0a11';
  ctx.beginPath();
  ctx.ellipse(0, 26 + mouthOpen * 2.5, 16.5, mouthH, 0, 0, Math.PI * 2);
  ctx.fill();
  // Warm tongue inside laughing mouth
  ctx.fillStyle = '#dc5b66';
  ctx.beginPath();
  ctx.ellipse(0, 26 + mouthH * 0.48, 10, mouthH * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle shadow under mustache for crisp separation against beard
  ctx.strokeStyle = 'rgba(130, 118, 106, 0.45)';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(-36, 28);
  ctx.quadraticCurveTo(-18, 22, 0, 19.5);
  ctx.quadraticCurveTo(18, 22, 36, 28);
  ctx.stroke();

  // Handlebar sculpted white mustache curving above the laughing mouth
  const mustGrad = ctx.createLinearGradient(0, 6, 0, 24);
  mustGrad.addColorStop(0, '#ffffff');
  mustGrad.addColorStop(1, '#dbd5cb');
  ctx.fillStyle = mustGrad;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.bezierCurveTo(-18, 8, -36, 18, -38, 28);
  ctx.bezierCurveTo(-24, 24, -12, 20, 0, 18);
  ctx.bezierCurveTo(12, 20, 24, 24, 38, 28);
  ctx.bezierCurveTo(36, 18, 18, 8, 0, 10);
  ctx.closePath();
  ctx.fill();

  // Round warm merry nose sitting right above the mustache
  const noseGrad = ctx.createRadialGradient(-3, 2, 1.5, 0, 5, 12);
  noseGrad.addColorStop(0, '#ffd4c0');
  noseGrad.addColorStop(0.55, '#eb8678');
  noseGrad.addColorStop(1, '#c9544f');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.ellipse(0, 5, 11.2, 8.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Little gold half-moon reading spectacles for extra realism & charm
  ctx.strokeStyle = 'rgba(246, 211, 101, 0.85)';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.arc(-16, -6, 9.5, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(16, -6, 9.5, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-6.5, -5.5);
  ctx.quadraticCurveTo(0, -8, 6.5, -5.5);
  ctx.stroke();

  ctx.restore(); // end head

  // --- Single seamless billowing moonlit snowdrift cloud anchoring Santa's base ---
  const snowGrad = ctx.createLinearGradient(0, 102, 0, 152);
  snowGrad.addColorStop(0, '#ffffff');
  snowGrad.addColorStop(0.55, '#eaf4ff');
  snowGrad.addColorStop(1, '#c8e0f4');
  ctx.fillStyle = snowGrad;
  ctx.beginPath();
  ctx.moveTo(-162, 138);
  ctx.quadraticCurveTo(-158, 114, -124, 114);
  ctx.quadraticCurveTo(-104, 104, -76, 106);
  ctx.quadraticCurveTo(-48, 98, -14, 106);
  ctx.quadraticCurveTo(22, 96, 56, 106);
  ctx.quadraticCurveTo(88, 102, 116, 112);
  ctx.quadraticCurveTo(154, 112, 162, 138);
  ctx.quadraticCurveTo(132, 149, 0, 150);
  ctx.quadraticCurveTo(-132, 149, -162, 138);
  ctx.closePath();
  ctx.fill();

  // Subtle moonlight rim along top snow crest
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-124, 114);
  ctx.quadraticCurveTo(-104, 104, -76, 106);
  ctx.quadraticCurveTo(-48, 98, -14, 106);
  ctx.quadraticCurveTo(22, 96, 56, 106);
  ctx.quadraticCurveTo(88, 102, 116, 112);
  ctx.stroke();

  // Return mouth position in local Santa coords for frost breath puffs
  return {
    mouthX: -Math.sin(headTilt) * 24,
    mouthY: headY + Math.cos(headTilt) * 24,
  };
}

/**
 * Plays a gentle, cheerful sleigh-bell shimmer on room switch (never throws if autoplay blocked).
 */
function playSleighBellChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ac = new AudioCtx();
    if (ac.state === 'suspended') {
      void ac.resume().catch(() => {});
    }
    const now = ac.currentTime;
    const notes = [1046.5, 1318.5, 1567.98, 2093.0];
    notes.forEach((freq, idx) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.028, now + idx * 0.085 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.45);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.48);
    });
    window.setTimeout(() => {
      void ac.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio errors in restricted contexts
  }
}

/**
 * Full-viewport realistic Santa Claus "Ho! Ho! Ho!" animation triggered when switching rooms.
 */
export function SantaHoHoTransition({
  roomName,
  soundEnabled = true,
  onComplete,
}: SantaHoHoTransitionProps) {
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

    if (soundEnabled) {
      playSleighBellChime();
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

    const DURATION = 2650;
    const startTime = performance.now();
    let lastTime = startTime;
    let animId = 0;

    const puffs: FrostPuff[] = [];
    const sparkles: SparkleParticle[] = [];
    const emittedHoPuff = [false, false, false];

    const hoWords: HoWord[] = [
      { text: 'HO!', startMs: 360, anchorAngle: -0.78, anchorDist: 196, driftX: -22, driftY: -22 },
      { text: 'HO!', startMs: 680, anchorAngle: 0.0, anchorDist: 215, driftX: 0, driftY: -28 },
      { text: 'HO!', startMs: 1000, anchorAngle: 0.78, anchorDist: 196, driftX: 22, driftY: -22 },
    ];

    // Seed gentle falling snow/gold sparkles
    for (let i = 0; i < 36; i++) {
      sparkles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 32,
        vy: 18 + Math.random() * 38,
        size: 3 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 2.2,
        age: 0,
        life: 2.2 + Math.random() * 0.9,
        kind: i % 3 === 0 ? 'gold' : 'snow',
      });
    }

    const draw = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const u = Math.min(1, elapsed / DURATION);

      ctx.clearRect(0, 0, width, height);

      // Smooth fade envelope for wintry backdrop veil
      const fadeIn = Math.min(1, elapsed / 260);
      const fadeOut = u > 0.78 ? Math.max(0, 1 - (u - 0.78) / 0.22) : 1;
      const veilAlpha = fadeIn * fadeOut;

      // 1. Subtle wintry vignette backdrop so Santa glows cleanly against the new room
      const veil = ctx.createRadialGradient(
        width / 2,
        height * 0.56,
        Math.min(width, height) * 0.14,
        width / 2,
        height * 0.52,
        Math.max(width, height) * 0.72,
      );
      veil.addColorStop(0, `rgba(10, 32, 22, ${0.42 * veilAlpha})`);
      veil.addColorStop(0.65, `rgba(4, 14, 10, ${0.62 * veilAlpha})`);
      veil.addColorStop(1, `rgba(2, 8, 6, ${0.76 * veilAlpha})`);
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, width, height);

      // 2. Ambient sparkling snow & gold stardust
      for (const s of sparkles) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vRot * dt;
        const a = veilAlpha * (s.kind === 'gold' ? 0.85 : 0.72);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        if (s.kind === 'gold') {
          ctx.fillStyle = `rgba(255, 224, 128, ${a})`;
          drawStar4(ctx, s.size);
        } else {
          ctx.strokeStyle = `rgba(235, 248, 255, ${a})`;
          ctx.lineWidth = 1.1;
          drawTinyCrystal(ctx, s.size);
        }
        ctx.restore();
      }

      // 3. Three rhythmic belly laughs for "Ho! Ho! Ho!"
      let laughBounce = 0;
      let mouthOpen = 0;
      let eyeSquint = 0;
      hoWords.forEach((h, i) => {
        const dtHo = elapsed - h.startMs;
        if (dtHo >= 0 && dtHo < 380) {
          const k = dtHo / 380;
          const pulse = Math.sin(k * Math.PI);
          laughBounce = Math.max(laughBounce, pulse);
          mouthOpen = Math.max(mouthOpen, Math.sin(Math.min(1, k * 1.15) * Math.PI));
          eyeSquint = Math.max(eyeSquint, pulse * 0.95);
        }
      });

      // Elastic pop-in from bottom edge & gentle tuck-away exit
      const enterP = Math.min(1, elapsed / 420);
      const enterEase = 1 - Math.pow(1 - enterP, 3);
      const exitP = u > 0.78 ? (u - 0.78) / 0.22 : 0;
      const exitEase = exitP * exitP;

      const scale = Math.min(1.08, Math.max(0.62, Math.min(width / 820, height / 620)));
      const santaX = width / 2;
      const restY = height * 0.62;
      const startY = height + 210 * scale;
      const santaY =
        startY +
        (restY - startY) * enterEase +
        exitEase * (height * 0.55) -
        Math.sin(enterP * Math.PI) * 18 * scale;

      const waveAngle = Math.sin(elapsed * 0.0115) * 0.28;
      const hatLag = Math.sin(elapsed * 0.009 - 0.6) * 0.45 + laughBounce * 0.35;

      // 4. Draw Santa Claus portrait
      ctx.save();
      ctx.translate(santaX, santaY);
      ctx.scale(scale, scale);
      ctx.globalAlpha = fadeOut;
      const mouthLocal = drawSantaPortrait(ctx, laughBounce, mouthOpen, eyeSquint, waveAngle, hatLag);
      ctx.restore();

      const mouthWorldX = santaX + mouthLocal.mouthX * scale;
      const mouthWorldY = santaY + mouthLocal.mouthY * scale;

      // Emit crisp cold frost breath puffs offset cleanly to Santa's right so his face stays sharp
      hoWords.forEach((h, i) => {
        if (!emittedHoPuff[i] && elapsed >= h.startMs + 30) {
          emittedHoPuff[i] = true;
          for (let k = 0; k < 3; k++) {
            puffs.push({
              x: mouthWorldX + (26 + Math.random() * 14) * scale,
              y: mouthWorldY + (-6 + (Math.random() - 0.5) * 10) * scale,
              vx: 44 + Math.random() * 42,
              vy: -32 - Math.random() * 34,
              r: (8 + Math.random() * 7) * scale,
              age: 0,
              life: 0.6 + Math.random() * 0.25,
            });
          }
        }
      });

      // Draw expanding cold frost puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const pf = puffs[i];
        pf.age += dt;
        if (pf.age >= pf.life) {
          puffs.splice(i, 1);
          continue;
        }
        const pr = pf.age / pf.life;
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
        const r = pf.r * (1 + pr * 1.9);
        const pg = ctx.createRadialGradient(pf.x, pf.y, 0, pf.x, pf.y, r);
        pg.addColorStop(0, `rgba(238, 248, 255, ${(1 - pr) * 0.36})`);
        pg.addColorStop(1, 'rgba(238, 248, 255, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(pf.x, pf.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Three animated "HO!" callouts held together in a triumphant arc above Santa
      hoWords.forEach((h) => {
        const dtHo = elapsed - h.startMs;
        if (dtHo < 0) return;
        const lifeMs = 2350 - h.startMs;
        if (dtHo > lifeMs) return;
        const p = dtHo / lifeMs;
        const popScale =
          dtHo < 180
            ? 0.3 + (dtHo / 180) * 0.94
            : dtHo < 320
              ? 1.24 - ((dtHo - 180) / 140) * 0.24
              : 1.0 + Math.sin(dtHo * 0.008) * 0.035;
        const alpha = dtHo < 140 ? dtHo / 140 : p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;

        const baseX = santaX + Math.sin(h.anchorAngle) * h.anchorDist * scale;
        const baseY = santaY - 122 * scale - Math.cos(h.anchorAngle) * h.anchorDist * 0.6 * scale;
        const wx = baseX + h.driftX * p * scale;
        const wy = baseY + h.driftY * p * scale;

        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(h.anchorAngle * 0.2);
        ctx.scale(popScale * scale, popScale * scale);
        ctx.globalAlpha = alpha * fadeOut;

        ctx.font = '900 46px Georgia, "Times New Roman", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Rich shadow + ruby outline + warm gilded cream fill
        ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        ctx.lineWidth = 7.5;
        ctx.strokeStyle = '#7c121d';
        ctx.lineJoin = 'round';
        ctx.strokeText(h.text, 0, 0);

        const textGrad = ctx.createLinearGradient(0, -24, 0, 22);
        textGrad.addColorStop(0, '#fff9d9');
        textGrad.addColorStop(0.55, '#fde047');
        textGrad.addColorStop(1, '#f59e0b');
        ctx.fillStyle = textGrad;
        ctx.fillText(h.text, 0, 0);

        // Little gold sparkle twinkling off the upper-right corner of each HO!
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fef08a';
        ctx.translate(46, -24);
        drawStar4(ctx, 7.5);
        ctx.restore();
      });

      // 6. Clean destination room label beneath Santa
      if (roomName) {
        ctx.save();
        ctx.globalAlpha = veilAlpha;
        const badgeY = Math.min(height - 46, santaY + 148 * scale);
        const label = `Entering ${roomName}`;
        ctx.font = `700 ${Math.round(14 * Math.max(0.85, scale))}px system-ui, -apple-system, sans-serif`;
        const textW = ctx.measureText(label).width;
        const padX = 20;
        const bw = textW + padX * 2;
        const bh = 32;
        ctx.fillStyle = 'rgba(8, 28, 18, 0.86)';
        ctx.strokeStyle = 'rgba(246, 211, 101, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(width / 2 - bw / 2, badgeY - bh / 2, bw, bh, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fef9c3';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, width / 2, badgeY + 0.5);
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
  }, [roomName, soundEnabled]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="santa-hoho-transition"
      aria-label={`Santa Claus welcoming you to ${roomName}`}
      className="fixed inset-0 w-full h-full pointer-events-none z-[185]"
    />
  );
}

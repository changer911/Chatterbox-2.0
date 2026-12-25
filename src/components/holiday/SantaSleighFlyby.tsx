import { useEffect, useRef } from 'react';

interface WakeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  age: number;
  life: number;
  kind: 'snow' | 'gold' | 'mist' | 'breath' | 'hoof';
  phase: number;
}

interface RibbonPoint {
  x: number;
  y: number;
  age: number;
}

interface SantaSleighFlybyProps {
  onComplete: () => void;
}

/**
 * Draws a crisp 6-pointed crystalline snowflake at the current canvas origin.
 */
function drawTinyCrystal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.48);
    ctx.lineTo(-r * 0.3, -r * 0.72);
    ctx.moveTo(0, -r * 0.48);
    ctx.lineTo(r * 0.3, -r * 0.72);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draws a tapered, muscular two-segment galloping reindeer leg with fetlock & cloven hoof.
 */
function drawLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  upperLen: number,
  lowerLen: number,
  upperAngle: number,
  kneeBend: number,
  coatColor: string,
  coatHighlight: string,
  hoofColor: string,
  baseWidth: number,
) {
  const kneeX = hipX + Math.sin(upperAngle) * upperLen;
  const kneeY = hipY + Math.cos(upperAngle) * upperLen;
  const lowerAngle = upperAngle + kneeBend;
  const footX = kneeX + Math.sin(lowerAngle) * lowerLen;
  const footY = kneeY + Math.cos(lowerAngle) * lowerLen;

  // Normal vectors for tapered organic silhouette
  const ux = Math.cos(upperAngle);
  const uy = -Math.sin(upperAngle);
  const lx = Math.cos(lowerAngle);
  const ly = -Math.sin(lowerAngle);

  const wHip = baseWidth * 0.85;
  const wKnee = baseWidth * 0.44;
  const wAnkle = baseWidth * 0.28;

  // Upper muscular segment (thigh / forearm)
  ctx.fillStyle = coatColor;
  ctx.beginPath();
  ctx.moveTo(hipX - ux * wHip, hipY - uy * wHip);
  ctx.lineTo(hipX + ux * wHip, hipY + uy * wHip);
  ctx.lineTo(kneeX + ux * wKnee, kneeY + uy * wKnee);
  ctx.lineTo(kneeX - ux * wKnee, kneeY - uy * wKnee);
  ctx.closePath();
  ctx.fill();

  // Subtle moonlight rim along leading edge of upper leg
  ctx.strokeStyle = coatHighlight;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(hipX + ux * wHip * 0.85, hipY + uy * wHip * 0.85);
  ctx.lineTo(kneeX + ux * wKnee * 0.85, kneeY + uy * wKnee * 0.85);
  ctx.stroke();

  // Slender lower cannon bone segment
  ctx.fillStyle = coatColor;
  ctx.beginPath();
  ctx.moveTo(kneeX - lx * wKnee, kneeY - ly * wKnee);
  ctx.lineTo(kneeX + lx * wKnee, kneeY + ly * wKnee);
  ctx.lineTo(footX + lx * wAnkle, footY + ly * wAnkle);
  ctx.lineTo(footX - lx * wAnkle, footY - ly * wAnkle);
  ctx.closePath();
  ctx.fill();

  // Soft joint rounding at knee
  ctx.beginPath();
  ctx.arc(kneeX, kneeY, wKnee * 0.96, 0, Math.PI * 2);
  ctx.fill();

  // Subtle dark dewclaw/fetlock tuft
  const fetX = kneeX + (footX - kneeX) * 0.84;
  const fetY = kneeY + (footY - kneeY) * 0.84;
  ctx.fillStyle = hoofColor;
  ctx.beginPath();
  ctx.arc(fetX - lx * 1.1, fetY - ly * 1.1, 0.95, 0, Math.PI * 2);
  ctx.fill();

  // Dark tapered cloven hoof
  ctx.save();
  ctx.translate(footX + Math.sin(lowerAngle) * 1.2, footY + Math.cos(lowerAngle) * 1.2);
  ctx.rotate(-lowerAngle * 0.45);
  ctx.fillStyle = hoofColor;
  ctx.beginPath();
  ctx.moveTo(-2.1, -0.8);
  ctx.lineTo(2.4, -0.8);
  ctx.lineTo(3.1, 1.9);
  ctx.lineTo(-1.3, 1.9);
  ctx.closePath();
  ctx.fill();
  // Specular glint on hoof front edge
  ctx.strokeStyle = 'rgba(220, 232, 245, 0.35)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(2.2, -0.4);
  ctx.lineTo(2.8, 1.5);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws lush, organically tapered branching caribou/reindeer antlers.
 */
function drawAntlers(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  tipColor: string,
  scale = 1,
) {
  const drawRack = (offsetX: number, offsetY: number, alpha: number, s: number) => {
    ctx.save();
    ctx.translate(x + offsetX, y + offsetY);
    ctx.scale(s, s);
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Thick base pedicle + main swept beam (drawn in tapering passes)
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-4, -7, -8, -13);
    ctx.stroke();

    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-7.5, -12.5);
    ctx.quadraticCurveTo(-12, -19, -18, -23);
    ctx.stroke();

    ctx.strokeStyle = tipColor;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-17, -22.5);
    ctx.quadraticCurveTo(-21, -26, -22, -29);
    ctx.stroke();

    // Forward-sweeping brow tine (signature caribou shovel tine)
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-3, -6);
    ctx.quadraticCurveTo(3, -10, 6, -15);
    ctx.stroke();
    ctx.strokeStyle = tipColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(5.2, -14);
    ctx.lineTo(8, -17);
    ctx.moveTo(3, -11.5);
    ctx.lineTo(5.5, -10.5);
    ctx.stroke();

    // Mid & crown tines
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9, -14);
    ctx.quadraticCurveTo(-7, -20, -6, -24);
    ctx.moveTo(-13, -19);
    ctx.quadraticCurveTo(-11, -25, -12, -29);
    ctx.stroke();

    ctx.strokeStyle = tipColor;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-16.5, -22);
    ctx.lineTo(-17, -27.5);
    ctx.moveTo(-6, -23.5);
    ctx.lineTo(-4.5, -26.5);
    ctx.stroke();

    ctx.restore();
  };

  // Far-side antler behind for natural 3D volume
  drawRack(2.6, 0.8, 0.62, scale * 0.92);
  // Near-side foreground antler
  drawRack(0, 0, 1.0, scale);
}

/**
 * Draws a single articulated reindeer in mid-gallop with thick winter ruff, harness, brass bell & optional Rudolph glow.
 */
function drawReindeer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  phase: number,
  scale: number,
  isBackRow: boolean,
  isRudolph: boolean,
  time: number,
): {
  collarTopX: number;
  collarTopY: number;
  traceX: number;
  traceY: number;
  bridleX: number;
  bridleY: number;
  noseX: number;
  noseY: number;
  hoofBackX: number;
  hoofBackY: number;
} {
  const bob = Math.sin(phase) * 4.2;
  const pitch = Math.cos(phase) * 0.088;

  const coat = isBackRow ? '#4d3324' : '#7b4f34';
  const coatMid = isBackRow ? '#5f4230' : '#966544';
  const coatDark = isBackRow ? '#321f15' : '#4e3120';
  const ruff = isBackRow ? '#b6ab9f' : '#efe7db';
  const ruffShadow = isBackRow ? '#86786b' : '#cbbcae';
  const rimHighlight = isBackRow ? 'rgba(205, 228, 255, 0.28)' : 'rgba(235, 245, 255, 0.52)';
  const antlerBase = isBackRow ? '#7e6955' : '#b79b7e';
  const antlerTip = isBackRow ? '#a89683' : '#e6d3be';
  const hoofColor = '#18100c';

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);
  ctx.rotate(pitch);

  const strideA = Math.sin(phase);
  const strideB = Math.sin(phase + 0.58);
  const strideC = Math.sin(phase + Math.PI);
  const strideD = Math.sin(phase + Math.PI + 0.58);

  // 1. Far-side legs (shaded slightly darker)
  drawLeg(
    ctx,
    -15.5,
    4,
    13,
    13.5,
    -0.52 + strideC * 0.58,
    0.58 + Math.max(0, -strideC) * 0.72,
    coatDark,
    'rgba(180,150,120,0.12)',
    hoofColor,
    4.6,
  );
  drawLeg(
    ctx,
    12.5,
    3,
    11.5,
    13.5,
    0.58 + strideD * 0.64,
    -0.38 - Math.max(0, strideD) * 0.82,
    coatDark,
    'rgba(180,150,120,0.12)',
    hoofColor,
    4.1,
  );

  // 2. Short fluffy white caribou tail
  ctx.fillStyle = ruff;
  ctx.beginPath();
  ctx.ellipse(-22.5, -3.5, 4.6, 2.7, -0.52 + Math.sin(phase * 2) * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // 3. Sculpted torso with warm-to-cool winter coat shading
  const bodyGrad = ctx.createLinearGradient(0, -12, 0, 11);
  bodyGrad.addColorStop(0, coatMid);
  bodyGrad.addColorStop(0.55, coat);
  bodyGrad.addColorStop(1, coatDark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-21, -2);
  ctx.bezierCurveTo(-19, -12, -5, -10, 6, -9);
  ctx.bezierCurveTo(15, -9, 22, -4, 21.5, 3);
  ctx.bezierCurveTo(20, 10, 10, 10.5, 0, 8.5);
  ctx.bezierCurveTo(-10, 7.5, -19.5, 8.5, -21, -2);
  ctx.closePath();
  ctx.fill();

  // Soft pale underbelly flank
  ctx.fillStyle = ruffShadow;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(1, 6.2, 13.5, 3.4, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Crisp moonlight rim highlight along the spine
  ctx.strokeStyle = rimHighlight;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-18, -6.5);
  ctx.quadraticCurveTo(-2, -11, 14, -7);
  ctx.stroke();

  // 4. Near-side legs
  drawLeg(
    ctx,
    -13.5,
    5,
    13,
    13.5,
    -0.44 + strideA * 0.62,
    0.58 + Math.max(0, -strideA) * 0.78,
    coat,
    rimHighlight,
    hoofColor,
    4.9,
  );
  drawLeg(
    ctx,
    14.5,
    4,
    11.5,
    13.5,
    0.56 + strideB * 0.7,
    -0.42 - Math.max(0, strideB) * 0.85,
    coat,
    rimHighlight,
    hoofColor,
    4.4,
  );

  // 5. Arched muscular neck, fluffy caribou chest ruff & sculpted head
  const neckSwing = Math.sin(phase - 0.55) * 0.08;
  ctx.save();
  ctx.translate(15, -5);
  ctx.rotate(neckSwing);

  // Main neck
  const neckGrad = ctx.createLinearGradient(-4, -15, 11, 5);
  neckGrad.addColorStop(0, coatMid);
  neckGrad.addColorStop(0.65, coat);
  neckGrad.addColorStop(1, coatDark);
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.moveTo(-5, 6);
  ctx.quadraticCurveTo(-2, -9, 6, -17);
  ctx.lineTo(13.5, -12.5);
  ctx.quadraticCurveTo(9, 1, 5, 10);
  ctx.closePath();
  ctx.fill();

  // Signature thick cream/white winter throat & chest mane
  const ruffGrad = ctx.createLinearGradient(0, -10, 12, 8);
  ruffGrad.addColorStop(0, ruff);
  ruffGrad.addColorStop(1, ruffShadow);
  ctx.fillStyle = ruffGrad;
  ctx.beginPath();
  ctx.moveTo(4, -11);
  ctx.quadraticCurveTo(10, -4, 9.5, 4);
  ctx.lineTo(7, 6);
  ctx.lineTo(8.5, 8.5);
  ctx.lineTo(5, 8);
  ctx.lineTo(5.5, 11);
  ctx.lineTo(1.5, 9);
  ctx.quadraticCurveTo(1, 0, 2, -9);
  ctx.closePath();
  ctx.fill();

  // Alert swept ear
  ctx.fillStyle = coatDark;
  ctx.beginPath();
  ctx.ellipse(4.5, -18.5, 2.3, 5.4, -0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ruffShadow;
  ctx.beginPath();
  ctx.ellipse(4.9, -18.2, 1.0, 3.2, -0.78, 0, Math.PI * 2);
  ctx.fill();

  // Organic branching caribou antlers
  drawAntlers(ctx, 6.8, -18.5, antlerBase, antlerTip, 0.98);

  // Sculpted head & brow
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(12.2, -14.2, 8.9, 4.6, 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Soft pale snout/muzzle
  ctx.fillStyle = isBackRow ? '#9e8977' : '#d2baa2';
  ctx.beginPath();
  ctx.ellipse(17.5, -12.4, 4.6, 2.75, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Subtle moonlight highlight along forehead
  ctx.strokeStyle = rimHighlight;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(7.5, -17.8);
  ctx.quadraticCurveTo(13, -17.2, 17, -14.8);
  ctx.stroke();

  // Expressive dark eye with catchlight
  ctx.fillStyle = '#120a07';
  ctx.beginPath();
  ctx.arc(11.6, -15.1, 1.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(11.95, -15.45, 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Delicate leather bridle cheek-strap & noseband
  ctx.strokeStyle = isBackRow ? '#5f161b' : '#8d1920';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(9, -17.5);
  ctx.quadraticCurveTo(11, -13, 14.5, -10.5);
  ctx.moveTo(15.5, -14.8);
  ctx.quadraticCurveTo(16.2, -12.3, 15, -10.2);
  ctx.stroke();

  // Nose (Rudolph gets a warm pulsing crimson beacon + crimson spill on muzzle!)
  if (isRudolph) {
    const pulse = 0.88 + 0.12 * Math.sin(time * 0.014);
    const spill = ctx.createRadialGradient(21.2, -12.4, 0, 21.2, -12.4, 30 * pulse);
    spill.addColorStop(0, 'rgba(255, 82, 72, 0.92)');
    spill.addColorStop(0.24, 'rgba(255, 42, 42, 0.46)');
    spill.addColorStop(0.58, 'rgba(255, 38, 38, 0.14)');
    spill.addColorStop(1, 'rgba(255, 38, 38, 0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.arc(21.2, -12.4, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff2929';
    ctx.beginPath();
    ctx.arc(21.0, -12.4, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd9d9';
    ctx.beginPath();
    ctx.arc(20.3, -13.2, 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#1b120d';
    ctx.beginPath();
    ctx.arc(21.0, -12.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end neck/head

  // 6. Ornate Crimson Leather Collar & Brass Jingle Bells
  ctx.strokeStyle = isBackRow ? '#631419' : '#a81d25';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(10.5, -8.5);
  ctx.quadraticCurveTo(17.5, -0.5, 11.5, 7.5);
  ctx.stroke();

  // Gilded collar piping
  ctx.strokeStyle = isBackRow ? '#9e7f34' : '#f1cb5a';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(11.3, -8);
  ctx.quadraticCurveTo(18.2, -0.5, 12.2, 7);
  ctx.stroke();

  // Body girth & saddle pad strap
  ctx.strokeStyle = '#361c10';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-2, -9.2);
  ctx.lineTo(-2, 8.6);
  ctx.stroke();
  ctx.fillStyle = isBackRow ? '#6d161b' : '#9c1b24';
  ctx.fillRect(-4.5, -9.5, 5, 4.5);

  // Trio of gleaming brass sleigh bells on the collar
  const drawBell = (bx: number, by: number, br: number) => {
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9d9';
    ctx.beginPath();
    ctx.arc(bx + br * 0.25, by - br * 0.28, br * 0.35, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBell(14.0, -3.5, 1.45);
  drawBell(15.2, 0.4, 1.8);
  drawBell(13.6, 4.2, 1.45);

  ctx.restore();

  // Transform world-space attachment anchors back through pitch/bob
  const cos = Math.cos(pitch);
  const sin = Math.sin(pitch);
  const toWorld = (lx: number, ly: number) => ({
    x: x + (lx * cos - ly * sin) * scale,
    y: y + bob + (lx * sin + ly * cos) * scale,
  });

  const collarTop = toWorld(12, -8);
  const trace = toWorld(13, 1.5);
  const bridle = toWorld(29, -15.5);
  const nose = toWorld(36, -17.5);
  const hoofBack = toWorld(-18, 28);

  return {
    collarTopX: collarTop.x,
    collarTopY: collarTop.y,
    traceX: trace.x,
    traceY: trace.y,
    bridleX: bridle.x,
    bridleY: bridle.y,
    noseX: nose.x,
    noseY: nose.y,
    hoofBackX: hoofBack.x,
    hoofBackY: hoofBack.y,
  };
}

/**
 * Draws Santa Claus inside his ornate 3D double-runner mahogany & gilded brass sleigh.
 */
function drawSantaAndSleigh(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
): {
  handX: number;
  handY: number;
  hitchX: number;
  hitchY: number;
  runnerTailX: number;
  runnerTailY: number;
} {
  const flutter = Math.sin(time * 0.015);
  const flutterSlow = Math.sin(time * 0.0085 + 1.4);

  ctx.save();
  ctx.translate(x, y);

  // --- Far-side runner behind sleigh for authentic 3D depth ---
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(138, 102, 36, 0.72)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-69, 9);
  ctx.quadraticCurveTo(-61, 13, -46, 13);
  ctx.lineTo(25, 13);
  ctx.bezierCurveTo(42, 13, 51, 2, 46, -6);
  ctx.stroke();

  // --- Gift sack & wrapped parcels piled in the rear ---
  const sackGrad = ctx.createRadialGradient(-45, -31, 3, -38, -22, 29);
  sackGrad.addColorStop(0, '#c89b67');
  sackGrad.addColorStop(0.65, '#8f6336');
  sackGrad.addColorStop(1, '#5d3c1e');
  ctx.fillStyle = sackGrad;
  ctx.beginPath();
  ctx.moveTo(-60, -7);
  ctx.bezierCurveTo(-66, -35, -48, -48, -34, -42);
  ctx.bezierCurveTo(-23, -37, -23, -22, -25, -7);
  ctx.closePath();
  ctx.fill();

  // Sack neck tie cord
  ctx.strokeStyle = '#e8bb55';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-44, -42);
  ctx.quadraticCurveTo(-36, -39, -29, -41);
  ctx.stroke();

  // Wrapped gifts with tiny ribbon bow loops
  const drawGift = (gx: number, gy: number, gw: number, gh: number, bodyCol: string, ribCol: string, rot: number) => {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(rot);
    ctx.fillStyle = bodyCol;
    ctx.fillRect(-gw / 2, -gh / 2, gw, gh);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-gw / 2, -gh / 2, gw, gh);
    ctx.fillStyle = ribCol;
    ctx.fillRect(-1.5, -gh / 2, 3, gh);
    ctx.fillRect(-gw / 2, -1.5, gw, 3);
    // Bow loops
    ctx.strokeStyle = ribCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-2.5, -gh / 2 - 1.5, 2.8, 1.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(2.5, -gh / 2 - 1.5, 2.8, 1.5, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  drawGift(-49, -45, 16, 14, '#136e48', '#f6d365', -0.26);
  drawGift(-31, -47, 14, 12, '#91192f', '#f8e4a8', 0.24);
  drawGift(-54, -33, 12, 10, '#c89b32', '#9c1b29', -0.12);

  // --- Santa Claus ---
  // Flowing velvet scarf & cape trailing in the winter wind
  ctx.fillStyle = '#cf242b';
  ctx.beginPath();
  ctx.moveTo(-12, -31);
  ctx.bezierCurveTo(-28, -34 + flutter * 3.5, -43, -27 - flutterSlow * 5, -58, -30 + flutter * 6.5);
  ctx.lineTo(-56, -23 + flutter * 6.5);
  ctx.bezierCurveTo(-41, -20 - flutterSlow * 4, -25, -26 + flutter * 3, -10, -25);
  ctx.closePath();
  ctx.fill();

  // Golden tufted velvet sleigh backrest peeking behind Santa
  ctx.fillStyle = '#5a0e16';
  ctx.beginPath();
  ctx.moveTo(-25, -14);
  ctx.quadraticCurveTo(-28, -32, -19, -35);
  ctx.lineTo(-14, -14);
  ctx.closePath();
  ctx.fill();

  // Crimson velvet coat torso with warm shadow gradient
  const coatGrad = ctx.createLinearGradient(-22, -36, 9, -8);
  coatGrad.addColorStop(0, '#d1202e');
  coatGrad.addColorStop(0.55, '#9d1421');
  coatGrad.addColorStop(1, '#610912');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-21, -8);
  ctx.bezierCurveTo(-23, -24, -15, -37, -3, -37);
  ctx.bezierCurveTo(7, -37, 12, -24, 9.5, -8);
  ctx.closePath();
  ctx.fill();

  // White fur trim collar
  ctx.fillStyle = '#f9f7f3';
  ctx.beginPath();
  ctx.ellipse(-3, -35.5, 11.5, 4.4, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Black leather belt & gilded brass buckle
  ctx.strokeStyle = '#1b1311';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-18, -17.5);
  ctx.quadraticCurveTo(-4, -14.5, 8, -17.5);
  ctx.stroke();
  ctx.strokeStyle = '#f6d365';
  ctx.lineWidth = 1.7;
  ctx.strokeRect(-4, -20, 6.8, 5.2);

  // Forward arm raised firmly holding the reins
  ctx.strokeStyle = '#bf1d2c';
  ctx.lineWidth = 7.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(3, -30);
  ctx.quadraticCurveTo(14, -29.5, 24, -26.5);
  ctx.stroke();

  // Fur cuff
  ctx.fillStyle = '#faf8f4';
  ctx.beginPath();
  ctx.ellipse(23, -26.5, 3.3, 5.0, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Leather mitten gripping the reins
  const handX = 27.5;
  const handY = -27;
  ctx.fillStyle = '#2d1a12';
  ctx.beginPath();
  ctx.arc(handX, handY, 4.0, 0, Math.PI * 2);
  ctx.fill();

  // Head & sculpted profile
  ctx.fillStyle = '#f2c1a0';
  ctx.beginPath();
  ctx.arc(-1.5, -43.5, 8.0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny nose bump in profile
  ctx.beginPath();
  ctx.arc(6.0, -42.5, 2.0, 0, Math.PI * 2);
  ctx.fill();

  // Warm rosy cheek reflecting the brass lantern glow ahead
  ctx.fillStyle = 'rgba(242, 118, 98, 0.56)';
  ctx.beginPath();
  ctx.ellipse(2.9, -41.6, 2.7, 1.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twinkling eye
  ctx.fillStyle = '#18100c';
  ctx.beginPath();
  ctx.arc(2.0, -45.0, 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(2.3, -45.3, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Full layered white beard & flowing mustache
  const beardGrad = ctx.createLinearGradient(-12, -41, 8, -24);
  beardGrad.addColorStop(0, '#dedbd5');
  beardGrad.addColorStop(0.45, '#faf8f4');
  beardGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = beardGrad;
  ctx.beginPath();
  ctx.moveTo(5.8, -41);
  ctx.bezierCurveTo(11.5, -35.5, 7, -25, -2.5, -23.5);
  ctx.bezierCurveTo(-13.5, -24.5, -14.5, -37, -8.5, -42.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(3.8, -39.5, 4.4, 2.2, 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Billowing velvet Santa hat
  ctx.fillStyle = '#cb1f2d';
  ctx.beginPath();
  ctx.moveTo(-10.5, -46.5);
  ctx.bezierCurveTo(-12.5, -57, -25, -58 + flutter * 3, -34, -49.5 + flutter * 4.5);
  ctx.bezierCurveTo(-25, -48.5 + flutter * 3, -15.5, -49.5, 5.5, -46.5);
  ctx.closePath();
  ctx.fill();

  // Plush white fur brim
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-2, -47.5, 9.7, 3.3, 0.09, 0, Math.PI * 2);
  ctx.fill();

  // Pom-pom
  ctx.beginPath();
  ctx.arc(-34, -49.5 + flutter * 4.5, 3.9, 0, Math.PI * 2);
  ctx.fill();

  // --- Near-side Wrought-Iron Struts & Gleaming Brass Runner ---
  ctx.strokeStyle = '#8b6523';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-43, 4);
  ctx.lineTo(-47, 17.5);
  ctx.moveTo(-8, 8);
  ctx.lineTo(-10, 17.5);
  ctx.moveTo(27, 2);
  ctx.lineTo(29, 17.5);
  ctx.stroke();

  const runnerGrad = ctx.createLinearGradient(-64, 17.5, 58, 2);
  runnerGrad.addColorStop(0, '#c09029');
  runnerGrad.addColorStop(0.45, '#f6d365');
  runnerGrad.addColorStop(0.85, '#fff5c2');
  runnerGrad.addColorStop(1, '#d9ab3e');
  ctx.strokeStyle = runnerGrad;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(-64, 13.5);
  ctx.quadraticCurveTo(-56, 17.5, -42, 17.5);
  ctx.lineTo(31, 17.5);
  ctx.bezierCurveTo(47, 17.5, 58, 6, 52.5, -2.5);
  ctx.bezierCurveTo(49, -7, 43, -5.5, 44, 0);
  ctx.stroke();

  // Specular glint on runner curve
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-36, 16.5);
  ctx.lineTo(29, 16.5);
  ctx.stroke();

  // --- Carved Mahogany & Crimson Lacquer Sleigh Body ---
  const woodGrad = ctx.createLinearGradient(-64, -29, 43, 12);
  woodGrad.addColorStop(0, '#62141a');
  woodGrad.addColorStop(0.38, '#ab262f');
  woodGrad.addColorStop(0.72, '#7d171d');
  woodGrad.addColorStop(1, '#470a0f');
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.moveTo(-63, -16);
  ctx.bezierCurveTo(-69, -29, -57, -35, -44, -29);
  ctx.bezierCurveTo(-36, -25, -30, -14, -18, -14);
  ctx.lineTo(15, -14);
  ctx.bezierCurveTo(23, -14, 25, -24.5, 35, -24.5);
  ctx.bezierCurveTo(43.5, -24.5, 45.5, -16, 37.5, -12);
  ctx.bezierCurveTo(42, -1, 31, 9.5, 11, 9.5);
  ctx.lineTo(-42, 9.5);
  ctx.bezierCurveTo(-59, 9.5, -63, -2, -63, -16);
  ctx.closePath();
  ctx.fill();

  // Gilded gold filigree border trim
  ctx.strokeStyle = '#f6d365';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Embossed decorative scroll panels
  ctx.strokeStyle = 'rgba(246, 211, 101, 0.58)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-49, -10);
  ctx.bezierCurveTo(-32, 3.5, 3, 3.5, 27, -10);
  ctx.moveTo(-43, -2);
  ctx.quadraticCurveTo(-18, 8.5, 13, -2);
  ctx.stroke();

  // Brass prow hitch ring where leather trace harness attaches
  const hitchX = 41.5;
  const hitchY = -10.5;
  ctx.strokeStyle = '#f6d365';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(hitchX, hitchY, 2.8, 0, Math.PI * 2);
  ctx.stroke();

  // Moonlight specular gleam on prow
  ctx.strokeStyle = 'rgba(255, 252, 224, 0.65)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(27, -23.5);
  ctx.quadraticCurveTo(37, -24.5, 40.5, -18);
  ctx.stroke();

  // --- Hanging Brass Carriage Lantern with Warm Flickering Light ---
  const lanternX = 45;
  const lanternY = -20.5;
  ctx.strokeStyle = '#d9b33e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, -22.5);
  ctx.quadraticCurveTo(43, -29, lanternX, lanternY - 4);
  ctx.stroke();

  const flicker = 0.88 + 0.12 * Math.sin(time * 0.022 + Math.sin(time * 0.049));
  const lanternGlow = ctx.createRadialGradient(
    lanternX,
    lanternY + 2,
    0,
    lanternX,
    lanternY + 2,
    54 * flicker,
  );
  lanternGlow.addColorStop(0, 'rgba(255, 238, 165, 0.95)');
  lanternGlow.addColorStop(0.2, 'rgba(255, 198, 92, 0.5)');
  lanternGlow.addColorStop(0.55, 'rgba(255, 165, 50, 0.12)');
  lanternGlow.addColorStop(1, 'rgba(255, 165, 50, 0)');
  ctx.fillStyle = lanternGlow;
  ctx.beginPath();
  ctx.arc(lanternX, lanternY + 2, 54 * flicker, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff5c2';
  ctx.fillRect(lanternX - 3.2, lanternY - 2, 6.4, 7.2);
  ctx.strokeStyle = '#473210';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(lanternX - 3.2, lanternY - 2, 6.4, 7.2);
  ctx.fillStyle = '#33220a';
  ctx.beginPath();
  ctx.moveTo(lanternX - 4.8, lanternY - 2);
  ctx.lineTo(lanternX, lanternY - 6.4);
  ctx.lineTo(lanternX + 4.8, lanternY - 2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  return {
    handX: x + handX,
    handY: y + handY,
    hitchX: x + hitchX,
    hitchY: y + hitchY,
    runnerTailX: x - 63,
    runnerTailY: y + 14,
  };
}

/**
 * Full-viewport realistic Santa Claus & 8-reindeer sleigh flyby triggered on message reply.
 */
export function SantaSleighFlyby({ onComplete }: SantaSleighFlybyProps) {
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

    const DURATION = 4800; // smooth, cinematic edge-to-edge crossing
    const startTime = performance.now();
    let lastTime = startTime;
    let animId = 0;
    const wake: WakeParticle[] = [];
    const ribbon: RibbonPoint[] = [];
    let spawnAccum = 0;

    const getTeamScale = () => Math.min(1.12, Math.max(0.58, width / 1160));

    // 4 staggered back/front pairs + Rudolph leading the front row
    const teamOffsets: Array<{
      dx: number;
      dy: number;
      phaseOffset: number;
      back: boolean;
      rudolph?: boolean;
    }> = [
      { dx: 120, dy: -16, phaseOffset: 0.4, back: true },
      { dx: 196, dy: -17, phaseOffset: 1.5, back: true },
      { dx: 272, dy: -18, phaseOffset: 2.6, back: true },
      { dx: 348, dy: -17, phaseOffset: 3.7, back: true },
      { dx: 132, dy: 4, phaseOffset: 0.0, back: false },
      { dx: 208, dy: 3, phaseOffset: 1.1, back: false },
      { dx: 284, dy: 2, phaseOffset: 2.2, back: false },
      { dx: 360, dy: 2, phaseOffset: 3.3, back: false, rudolph: true },
    ];

    // Flight arc centered cleanly in the open dark sky band below the header bar
    const getFlightPoint = (u: number) => {
      const s = getTeamScale();
      const startX = -460 * s;
      const endX = width + 220 * s;
      const x = startX + (endX - startX) * u;
      const yBase = Math.max(225, height * 0.43);
      const arc = -Math.sin(u * Math.PI) * Math.min(110, height * 0.14);
      const undulate = Math.sin(u * Math.PI * 3) * 14;
      const y = yBase + arc + undulate;
      return { x, y };
    };

    const draw = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const u = Math.min(1, elapsed / DURATION);

      ctx.clearRect(0, 0, width, height);

      const pNow = getFlightPoint(u);
      const pNext = getFlightPoint(Math.min(1, u + 0.005));
      const angle = Math.atan2(pNext.y - pNow.y, pNext.x - pNow.x);
      const depthScale = getTeamScale() * (0.88 + 0.18 * Math.sin(u * Math.PI));

      // Soft ambient sky halo around the sleigh team so silhouette gleams against chat
      const skyGlow = ctx.createRadialGradient(
        pNow.x + 120 * depthScale,
        pNow.y,
        24,
        pNow.x + 120 * depthScale,
        pNow.y,
        340 * depthScale,
      );
      skyGlow.addColorStop(0, 'rgba(255, 226, 155, 0.14)');
      skyGlow.addColorStop(0.45, 'rgba(165, 215, 255, 0.08)');
      skyGlow.addColorStop(1, 'rgba(10, 25, 45, 0)');
      ctx.fillStyle = skyGlow;
      ctx.fillRect(0, 0, width, height);

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const tailX = pNow.x + (-63 * cosA - 14 * sinA) * depthScale;
      const tailY = pNow.y + (-63 * sinA + 14 * cosA) * depthScale;

      // Record ribbon trail behind the curved brass runners
      if (u < 0.99) {
        ribbon.push({ x: tailX, y: tailY, age: 0 });
      }
      for (let i = ribbon.length - 1; i >= 0; i--) {
        ribbon[i].age += dt;
        if (ribbon[i].age > 1.45) {
          ribbon.splice(i, 1);
        }
      }

      // Draw sweeping golden-frost magic slipstream ribbon with subtle wind undulation
      if (ribbon.length > 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const wave = (idx: number, age: number) =>
          Math.sin(now * 0.0055 - idx * 0.18) * Math.min(1, age * 1.4) * 5.5 * depthScale;
        for (let i = 1; i < ribbon.length; i++) {
          const p0 = ribbon[i - 1];
          const p1 = ribbon[i];
          const y0 = p0.y + wave(i - 1, p0.age);
          const y1 = p1.y + wave(i, p1.age);
          const alpha = Math.max(0, 1 - p1.age / 1.45);
          // Outer icy mist band
          ctx.strokeStyle = `rgba(210, 238, 255, ${alpha * 0.16})`;
          ctx.lineWidth = (1.5 + alpha * 17) * depthScale;
          ctx.beginPath();
          ctx.moveTo(p0.x, y0);
          ctx.lineTo(p1.x, y1);
          ctx.stroke();

          // Inner warm golden stardust filament
          ctx.strokeStyle = `rgba(255, 224, 130, ${alpha * 0.38})`;
          ctx.lineWidth = (0.7 + alpha * 3.4) * depthScale;
          ctx.beginPath();
          ctx.moveTo(p0.x, y0 + 1);
          ctx.lineTo(p1.x, y1 + 1);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Spawn rich trailing stardust, snowflakes & vapor mist
      spawnAccum += dt;
      if (spawnAccum >= 0.014 && u < 0.99) {
        spawnAccum = 0;
        for (let k = 0; k < 3; k++) {
          wake.push({
            x: tailX + (Math.random() - 0.5) * 18,
            y: tailY + (Math.random() - 0.5) * 16,
            vx: -32 - Math.random() * 68,
            vy: 6 + (Math.random() - 0.5) * 32,
            size: 1.4 + Math.random() * 2.8,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 2.2,
            age: 0,
            life: 1.0 + Math.random() * 0.9,
            kind: 'gold',
            phase: Math.random() * Math.PI * 2,
          });
        }
        wake.push({
          x: tailX + (Math.random() - 0.5) * 28,
          y: tailY - 8 + (Math.random() - 0.5) * 24,
          vx: -24 - Math.random() * 44,
          vy: 14 + Math.random() * 34,
          size: 4.8 + Math.random() * 6.8,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 2.6,
          age: 0,
          life: 1.3 + Math.random() * 0.9,
          kind: 'snow',
          phase: Math.random() * Math.PI * 2,
        });
        wake.push({
          x: tailX,
          y: tailY - 3,
          vx: -18 - Math.random() * 14,
          vy: (Math.random() - 0.5) * 10,
          size: 11 + Math.random() * 15,
          rot: 0,
          vRot: 0,
          age: 0,
          life: 0.8 + Math.random() * 0.45,
          kind: 'mist',
          phase: 0,
        });
      }

      // Draw wake particles
      for (let i = wake.length - 1; i >= 0; i--) {
        const w = wake[i];
        w.age += dt;
        if (w.age >= w.life) {
          wake.splice(i, 1);
          continue;
        }
        const prog = w.age / w.life;
        w.x += (w.vx + (w.kind === 'snow' ? Math.sin(w.age * 4 + w.phase) * 18 : 0)) * dt;
        w.y += w.vy * dt;
        if (w.kind === 'snow') w.vy += 12 * dt;
        w.rot += w.vRot * dt;

        const alpha =
          (1 - Math.pow(prog, 1.35)) *
          (w.kind === 'mist' ? 0.16 : w.kind === 'gold' ? 0.92 : w.kind === 'hoof' ? 0.65 : 0.88);
        if (w.kind === 'mist') {
          const r = w.size * (1 + prog * 1.45);
          const mg = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, r);
          mg.addColorStop(0, `rgba(225, 244, 255, ${alpha})`);
          mg.addColorStop(1, 'rgba(225, 244, 255, 0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
          ctx.fill();
        } else if (w.kind === 'gold' || w.kind === 'hoof') {
          const tw = 0.65 + 0.35 * Math.sin(w.age * 16 + w.phase);
          ctx.fillStyle =
            w.kind === 'hoof'
              ? `rgba(230, 245, 255, ${alpha * tw})`
              : `rgba(255, 224, 130, ${alpha * tw})`;
          ctx.beginPath();
          ctx.arc(w.x, w.y, w.size * (1 - prog * 0.45), 0, Math.PI * 2);
          ctx.fill();
        } else if (w.kind === 'breath') {
          const r = w.size * (1 + prog * 2.2);
          ctx.fillStyle = `rgba(235, 246, 255, ${alpha * 0.42})`;
          ctx.beginPath();
          ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.save();
          ctx.translate(w.x, w.y);
          ctx.rotate(w.rot);
          ctx.strokeStyle = `rgba(238, 250, 255, ${alpha})`;
          ctx.lineWidth = 1.05;
          drawTinyCrystal(ctx, w.size * (0.95 - prog * 0.25));
          ctx.restore();
        }
      }

      // Draw sleigh & 8-reindeer team in flight-tangent local frame
      ctx.save();
      ctx.translate(pNow.x, pNow.y);
      ctx.rotate(angle);
      ctx.scale(depthScale, depthScale);

      const gallopPhase = elapsed * 0.0155;

      // Seamless soft volumetric haze cast forward from Rudolph's glowing nose (no hard edge)
      const beamGrad = ctx.createRadialGradient(410, -14, 0, 410, -14, 118);
      beamGrad.addColorStop(0, 'rgba(255, 92, 76, 0.24)');
      beamGrad.addColorStop(0.28, 'rgba(255, 148, 120, 0.11)');
      beamGrad.addColorStop(0.62, 'rgba(255, 198, 155, 0.035)');
      beamGrad.addColorStop(1, 'rgba(255, 198, 155, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.arc(410, -14, 118, 0, Math.PI * 2);
      ctx.fill();

      // 1. Back-row reindeer team (drawn darker behind)
      const backAnchors = teamOffsets
        .filter((t) => t.back)
        .map((t) => drawReindeer(ctx, t.dx, t.dy, gallopPhase + t.phaseOffset, 0.88, true, false, now));

      // 2. Back-row lower harness trace + upper control rein
      ctx.strokeStyle = 'rgba(135, 86, 42, 0.58)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      let prevX = 36;
      let prevY = -12;
      for (const h of backAnchors) {
        ctx.moveTo(prevX, prevY);
        ctx.quadraticCurveTo((prevX + h.traceX) / 2, Math.max(prevY, h.traceY) + 4, h.traceX, h.traceY);
        prevX = h.traceX;
        prevY = h.traceY;
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(198, 150, 74, 0.52)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      prevX = 27.5;
      prevY = -27;
      for (const h of backAnchors) {
        ctx.moveTo(prevX, prevY);
        ctx.quadraticCurveTo(
          (prevX + h.collarTopX) / 2,
          Math.max(prevY, h.collarTopY) + 7,
          h.collarTopX,
          h.collarTopY,
        );
        prevX = h.collarTopX;
        prevY = h.collarTopY;
      }
      ctx.stroke();

      // 3. Santa & 3D double-runner mahogany sleigh
      const sleighPts = drawSantaAndSleigh(ctx, 0, 0, now);

      // 4. Front-row reindeer (Rudolph leads!)
      const frontAnchors = teamOffsets
        .filter((t) => !t.back)
        .map((t) =>
          drawReindeer(ctx, t.dx, t.dy, gallopPhase + t.phaseOffset, 1.0, false, Boolean(t.rudolph), now),
        );

      // 5. Front-row lower leather trace shafts connecting sleigh hitch ring -> collar rings
      ctx.strokeStyle = '#6f2e1f';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      prevX = sleighPts.hitchX;
      prevY = sleighPts.hitchY;
      for (const h of frontAnchors) {
        ctx.moveTo(prevX, prevY);
        ctx.quadraticCurveTo((prevX + h.traceX) / 2, Math.max(prevY, h.traceY) + 4.5, h.traceX, h.traceY);
        prevX = h.traceX;
        prevY = h.traceY;
      }
      ctx.stroke();

      // 6. Taut gilded upper leather reins from Santa's mitten -> collar tops -> Rudolph's bridle
      ctx.strokeStyle = '#dfae54';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      prevX = sleighPts.handX;
      prevY = sleighPts.handY;
      for (let i = 0; i < frontAnchors.length; i++) {
        const h = frontAnchors[i];
        const targetX = i === frontAnchors.length - 1 ? h.bridleX : h.collarTopX;
        const targetY = i === frontAnchors.length - 1 ? h.bridleY : h.collarTopY;
        ctx.moveTo(prevX, prevY);
        ctx.quadraticCurveTo((prevX + targetX) / 2, Math.max(prevY, targetY) + 6.5, targetX, targetY);
        prevX = targetX;
        prevY = targetY;
      }
      ctx.stroke();

      ctx.restore();

      // Delicate hoof frost sparkles & Rudolph's cold breath puffs
      if (u < 0.96) {
        if (Math.random() < 0.28) {
          const rud = frontAnchors[frontAnchors.length - 1];
          if (rud) {
            const rx = pNow.x + (rud.noseX * cosA - rud.noseY * sinA) * depthScale;
            const ry = pNow.y + (rud.noseX * sinA + rud.noseY * cosA) * depthScale;
            wake.push({
              x: rx,
              y: ry,
              vx: -42 - Math.random() * 28,
              vy: -12 + (Math.random() - 0.5) * 14,
              size: 3.5 + Math.random() * 3.2,
              rot: 0,
              vRot: 0,
              age: 0,
              life: 0.45 + Math.random() * 0.3,
              kind: 'breath',
              phase: 0,
            });
          }
        }
        if (Math.random() < 0.38) {
          const pick = frontAnchors[Math.floor(Math.random() * frontAnchors.length)];
          if (pick) {
            const hx = pNow.x + (pick.hoofBackX * cosA - pick.hoofBackY * sinA) * depthScale;
            const hy = pNow.y + (pick.hoofBackX * sinA + pick.hoofBackY * cosA) * depthScale;
            wake.push({
              x: hx,
              y: hy,
              vx: -38 - Math.random() * 30,
              vy: 8 + Math.random() * 18,
              size: 1.3 + Math.random() * 1.9,
              rot: 0,
              vRot: 0,
              age: 0,
              life: 0.55 + Math.random() * 0.35,
              kind: 'hoof',
              phase: Math.random() * Math.PI * 2,
            });
          }
        }
      }

      if (elapsed < DURATION || wake.length > 0 || ribbon.length > 0) {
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
      data-testid="santa-sleigh-flyby"
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[190]"
    />
  );
}

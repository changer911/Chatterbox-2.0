import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AvatarConfig3D } from './types';
import { getAvatarItemById } from './avatar3dCatalog';

export interface AvatarSceneController {
  updateConfig: (config: AvatarConfig3D) => void;
  resetCamera: () => void;
  setTurntable: (enabled: boolean) => void;
  captureSnapshot: () => string;
  dispose: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function drawFaceTexture(faceId: string, skinHex: string, maxAniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = skinHex;
      ctx.fillRect(0, 0, w, h);

      // Subtle blush
      ctx.fillStyle = 'rgba(255, 110, 120, 0.16)';
      ctx.beginPath();
      ctx.ellipse(66, 152, 20, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(190, 152, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      if (faceId === 'face-smile') {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.ellipse(90, 108, 12, 18, 0, 0, Math.PI * 2);
        ctx.ellipse(166, 108, 12, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(94, 102, 4, 0, Math.PI * 2);
        ctx.arc(170, 102, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(128, 134, 42, 0.22 * Math.PI, 0.78 * Math.PI);
        ctx.stroke();
      } else if (faceId === 'face-cool-wink') {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.ellipse(88, 108, 12, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(92, 102, 4, 0, Math.PI * 2);
        ctx.fill();
        // Wink arc
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(166, 114, 16, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        // Smirk
        ctx.beginPath();
        ctx.moveTo(96, 166);
        ctx.quadraticCurveTo(138, 188, 170, 152);
        ctx.stroke();
      } else if (faceId === 'face-determined') {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.ellipse(90, 114, 11, 14, 0, 0, Math.PI * 2);
        ctx.ellipse(166, 114, 11, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(64, 82);
        ctx.lineTo(108, 96);
        ctx.moveTo(192, 82);
        ctx.lineTo(148, 96);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(96, 164);
        ctx.quadraticCurveTo(128, 176, 162, 156);
        ctx.stroke();
      } else if (faceId === 'face-star-eyes') {
        const drawStar = (cx: number, cy: number, r: number, color: string) => {
          ctx.fillStyle = color;
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? r : r * 0.45;
            const ang = (i * Math.PI) / 5 - Math.PI / 2;
            const x = cx + Math.cos(ang) * rad;
            const y = cy + Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
        };
        drawStar(88, 108, 22, '#facc15');
        drawStar(168, 108, 22, '#facc15');
        drawStar(88, 108, 10, '#fef9c3');
        drawStar(168, 108, 10, '#fef9c3');
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.arc(128, 148, 30, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.ellipse(128, 168, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (faceId === 'face-gamer-visor') {
        ctx.fillStyle = '#090d16';
        ctx.fillRect(46, 90, 74, 34);
        ctx.fillRect(136, 90, 74, 34);
        ctx.fillRect(114, 96, 28, 12);
        ctx.fillRect(36, 96, 16, 8);
        ctx.fillRect(204, 96, 16, 8);
        // Pixel shine
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(58, 96, 16, 8);
        ctx.fillRect(74, 104, 10, 8);
        ctx.fillRect(148, 96, 16, 8);
        ctx.fillRect(164, 104, 10, 8);
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(98, 162);
        ctx.quadraticCurveTo(128, 180, 160, 158);
        ctx.stroke();
      } else {
        // face-laser-eyes
        ctx.fillStyle = '#0a160c';
        ctx.beginPath();
        ctx.ellipse(88, 110, 22, 16, -0.15, 0, Math.PI * 2);
        ctx.ellipse(168, 110, 22, 16, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9cfc33';
        ctx.beginPath();
        ctx.ellipse(88, 110, 14, 9, -0.15, 0, Math.PI * 2);
        ctx.ellipse(168, 110, 14, 9, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ecfccb';
        ctx.beginPath();
        ctx.arc(88, 110, 4, 0, Math.PI * 2);
        ctx.arc(168, 110, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#11181c';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(98, 166);
        ctx.quadraticCurveTo(128, 154, 158, 166);
        ctx.stroke();
      }
    },
    maxAniso,
  );
}

function drawShirtTexture(shirtId: string, baseHex: string, accentHex: string, maxAniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      // Subtle fabric weave
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let y = 0; y < h; y += 8) {
        ctx.fillRect(0, y, w, 2);
      }

      if (shirtId === 'shirt-emerald-tee') {
        ctx.fillStyle = '#0a2e16';
        ctx.beginPath();
        ctx.arc(128, 0, 44, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(128, 128, 42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.moveTo(128, 96);
        ctx.lineTo(154, 146);
        ctx.lineTo(102, 146);
        ctx.closePath();
        ctx.fill();
      } else if (shirtId === 'shirt-slate-hoodie') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(88, 168, 80, 62);
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(108, 18);
        ctx.lineTo(108, 112);
        ctx.moveTo(148, 18);
        ctx.lineTo(148, 112);
        ctx.stroke();
        ctx.fillStyle = accentHex;
        ctx.fillRect(104, 108, 8, 10);
        ctx.fillRect(144, 108, 8, 10);
      } else if (shirtId === 'shirt-varsity') {
        ctx.fillStyle = accentHex;
        ctx.fillRect(0, 214, w, 18);
        ctx.fillRect(120, 0, 16, h);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 74px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('C', 74, 128);
      } else if (shirtId === 'shirt-tech-vest') {
        ctx.fillStyle = '#27272a';
        ctx.fillRect(42, 0, 32, h);
        ctx.fillRect(182, 0, 32, h);
        ctx.fillStyle = accentHex;
        ctx.fillRect(48, 110, 20, 12);
        ctx.fillRect(188, 110, 20, 12);
        ctx.fillRect(74, 134, 108, 6);
        ctx.fillRect(96, 178, 64, 12);
      } else if (shirtId === 'shirt-flame-jersey') {
        ctx.fillStyle = accentHex;
        ctx.fillRect(0, 186, w, 14);
        ctx.fillRect(0, 212, w, 10);
        ctx.fillStyle = '#18181b';
        ctx.font = 'bold 88px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('07', 128, 146);
      } else if (shirtId === 'shirt-doom-armor') {
        // Metallic chest plates & gold trim
        ctx.fillStyle = '#1b3818';
        ctx.fillRect(18, 28, 220, 110);
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 10;
        ctx.strokeRect(22, 32, 212, 102);
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.arc(58, 52, 16, 0, Math.PI * 2);
        ctx.arc(198, 52, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9cfc33';
        ctx.beginPath();
        ctx.arc(128, 84, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d4af37';
        ctx.fillRect(0, 198, w, 24);
      } else if (shirtId === 'shirt-galaxy-suit') {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#1e1b4b');
        grad.addColorStop(0.5, '#581c87');
        grad.addColorStop(1, '#0f172a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 42; i++) {
          const sx = ((i * 73) % 240) + 8;
          const sy = ((i * 137) % 240) + 8;
          const sr = i % 5 === 0 ? 3.2 : 1.6;
          ctx.fillStyle = i % 3 === 0 ? '#e879f9' : '#f8fafc';
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(128, 128, 66, 22, -0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    maxAniso,
  );
}

function drawPantsTexture(pantsId: string, baseHex: string, accentHex: string, maxAniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(
    128,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      // Belt band
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(0, 0, w, 26);

      if (pantsId === 'pants-neon-stripes') {
        ctx.fillStyle = accentHex;
        ctx.fillRect(10, 26, 12, 185);
        ctx.fillRect(w - 22, 26, 12, 185);
      } else if (pantsId === 'pants-camo-tactical') {
        ctx.fillStyle = '#1e3521';
        ctx.fillRect(12, 48, 42, 36);
        ctx.fillRect(68, 92, 46, 38);
        ctx.fillStyle = accentHex;
        ctx.fillRect(18, 148, 32, 18);
      } else if (pantsId === 'pants-gold-greaves') {
        ctx.fillStyle = accentHex;
        ctx.fillRect(12, 130, w - 24, 66);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 4;
        ctx.strokeRect(14, 132, w - 28, 62);
      } else if (pantsId === 'pants-white-joggers') {
        ctx.fillStyle = accentHex;
        ctx.fillRect(0, 198, w, 16);
      }

      // Sneakers
      ctx.fillStyle = pantsId === 'pants-gold-greaves' ? '#eab308' : '#111827';
      ctx.fillRect(0, 212, w, 30);
      ctx.fillStyle = pantsId === 'pants-neon-stripes' ? '#22d3ee' : '#f8fafc';
      ctx.fillRect(0, 240, w, 16);
    },
    maxAniso,
  );
}

function disposeGroupResources(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.roughnessMap?.dispose();
        std.normalMap?.dispose();
        m.dispose();
      }
    }
  });
}

export function createAvatar3DScene(
  container: HTMLElement,
  initialConfig: AvatarConfig3D,
): AvatarSceneController {
  const isSoftwareGl = detectSoftwareGl();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(container.clientWidth || 640, container.clientHeight || 480);
  container.innerHTML = '';
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c1712');
  scene.fog = new THREE.Fog('#0c1712', 11, 24);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    36,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.1,
    60,
  );
  const defaultCamPos = new THREE.Vector3(0, 2.35, 6.2);
  const defaultTarget = new THREE.Vector3(0, 1.58, 0);
  camera.position.copy(defaultCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(defaultTarget);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 3.0;
  controls.maxDistance = 10.0;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.update();

  // Studio 3-point lighting rig
  const hemi = new THREE.HemisphereLight('#c4f1d8', '#1f2937', 0.85);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff5e4', 2.1);
  keyLight.position.set(4.5, 7.5, 5.5);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -4;
  keyLight.shadow.camera.right = 4;
  keyLight.shadow.camera.top = 5;
  keyLight.shadow.camera.bottom = -1;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#93c5fd', 0.7);
  fillLight.position.set(-5, 3.5, 3);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#9cfc33', 0.9);
  rimLight.position.set(0, 4.5, -5.5);
  scene.add(rimLight);

  // Studio pedestal turntable
  const pedestalGroup = new THREE.Group();
  const baseDiscGeo = new THREE.CylinderGeometry(1.75, 1.9, 0.16, 48);
  const baseDiscMat = new THREE.MeshStandardMaterial({
    color: '#112219',
    roughness: 0.45,
    metalness: 0.35,
  });
  const baseDisc = new THREE.Mesh(baseDiscGeo, baseDiscMat);
  baseDisc.position.y = -0.08;
  baseDisc.receiveShadow = true;
  pedestalGroup.add(baseDisc);

  const ringGeo = new THREE.TorusGeometry(1.76, 0.025, 12, 64);
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#4ade80',
    emissive: '#22c55e',
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.8,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = -0.005;
  pedestalGroup.add(ringMesh);

  // Radial contact shadow plane
  const shadowTex = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(0,0,0,0.65)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    1,
  );
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.72 }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.008;
  pedestalGroup.add(shadowPlane);

  // Floor expanse so horizon fog blends smoothly
  const floorMesh = new THREE.Mesh(
    new THREE.CircleGeometry(24, 48),
    new THREE.MeshStandardMaterial({ color: '#0d1a14', roughness: 0.88, metalness: 0.05 }),
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -0.17;
  floorMesh.receiveShadow = true;
  pedestalGroup.add(floorMesh);

  scene.add(pedestalGroup);

  const avatarRoot = new THREE.Group();
  scene.add(avatarRoot);

  let currentAvatar: THREE.Group | null = null;
  let headPivot: THREE.Group | null = null;
  let leftArmPivot: THREE.Group | null = null;
  let rightArmPivot: THREE.Group | null = null;
  let haloRef: THREE.Object3D | null = null;
  let wingsRef: THREE.Group | null = null;

  let turntableEnabled = true;
  let disposed = false;
  let resettingCam = false;
  let frameId = 0;

  const buildAvatar = (cfg: AvatarConfig3D) => {
    if (currentAvatar) {
      avatarRoot.remove(currentAvatar);
      disposeGroupResources(currentAvatar);
    }

    const skinItem = getAvatarItemById(cfg.skin);
    const faceItem = getAvatarItemById(cfg.face);
    const hairItem = getAvatarItemById(cfg.hair);
    const shirtItem = getAvatarItemById(cfg.shirt);
    const pantsItem = getAvatarItemById(cfg.pants);
    const accItem = getAvatarItemById(cfg.accessory);

    const skinColor = skinItem?.swatch ?? '#f6d1b0';
    const hairColor = hairItem?.swatch ?? '#3f2e21';
    const hairAccent = hairItem?.accent ?? hairColor;
    const shirtColor = shirtItem?.swatch ?? '#15803d';
    const shirtAccent = shirtItem?.accent ?? '#86efac';
    const pantsColor = pantsItem?.swatch ?? '#1e293b';
    const pantsAccent = pantsItem?.accent ?? '#475569';
    const isArmor = shirtItem?.id === 'shirt-doom-armor';
    const isMetallicSkin = skinItem?.id === 'skin-obsidian';

    const g = new THREE.Group();

    const skinMat = new THREE.MeshStandardMaterial({
      color: skinColor,
      roughness: isMetallicSkin ? 0.28 : 0.62,
      metalness: isMetallicSkin ? 0.72 : 0.02,
    });

    const pantsTex = drawPantsTexture(pantsItem?.id ?? 'pants-dark-jeans', pantsColor, pantsAccent, maxAniso);
    const pantsMat = new THREE.MeshStandardMaterial({
      map: pantsTex,
      roughness: pantsItem?.id === 'pants-gold-greaves' ? 0.32 : 0.78,
      metalness: pantsItem?.id === 'pants-gold-greaves' ? 0.65 : 0.04,
    });

    const shirtTex = drawShirtTexture(shirtItem?.id ?? 'shirt-emerald-tee', shirtColor, shirtAccent, maxAniso);
    const shirtFrontMat = new THREE.MeshStandardMaterial({
      map: shirtTex,
      roughness: isArmor ? 0.3 : 0.72,
      metalness: isArmor ? 0.72 : 0.05,
    });
    const shirtSideMat = new THREE.MeshStandardMaterial({
      color: shirtColor,
      roughness: isArmor ? 0.3 : 0.74,
      metalness: isArmor ? 0.72 : 0.05,
    });

    // Legs (grounded flush at y = 0)
    const legGeo = new RoundedBoxGeometry(0.46, 0.96, 0.46, 3, 0.055);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.25, 0.48, 0);
    leftLeg.castShadow = true;
    leftLeg.receiveShadow = true;
    g.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo.clone(), pantsMat);
    rightLeg.position.set(0.25, 0.48, 0);
    rightLeg.castShadow = true;
    rightLeg.receiveShadow = true;
    g.add(rightLeg);

    // Belt buckle accent
    const beltMesh = new THREE.Mesh(
      new RoundedBoxGeometry(0.98, 0.1, 0.54, 2, 0.02),
      new THREE.MeshStandardMaterial({
        color: isArmor ? '#d4af37' : '#111827',
        roughness: isArmor ? 0.25 : 0.6,
        metalness: isArmor ? 0.85 : 0.1,
      }),
    );
    beltMesh.position.set(0, 0.99, 0);
    g.add(beltMesh);

    // Torso
    const torsoGeo = new RoundedBoxGeometry(0.98, 1.02, 0.52, 3, 0.06);
    const torso = new THREE.Mesh(torsoGeo, [
      shirtSideMat,
      shirtSideMat,
      shirtSideMat,
      shirtSideMat,
      shirtFrontMat,
      shirtSideMat,
    ]);
    torso.position.set(0, 1.51, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    g.add(torso);

    // Neck cylinder
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.14, 16), skinMat);
    neck.position.set(0, 2.06, 0);
    g.add(neck);

    // Arms (pivoted at shoulder)
    const buildArm = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.72, 1.92, 0);
      const sleeve = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.62, 0.42, 3, 0.055), shirtSideMat);
      sleeve.position.set(0, -0.22, 0);
      sleeve.castShadow = true;
      pivot.add(sleeve);

      const forearm = new THREE.Mesh(new RoundedBoxGeometry(0.39, 0.44, 0.39, 3, 0.055), skinMat);
      forearm.position.set(0, -0.68, 0);
      forearm.castShadow = true;
      pivot.add(forearm);

      g.add(pivot);
      return pivot;
    };
    leftArmPivot = buildArm(-1);
    rightArmPivot = buildArm(1);

    // Head pivot
    headPivot = new THREE.Group();
    headPivot.position.set(0, 2.13, 0);

    const faceTex = drawFaceTexture(faceItem?.id ?? 'face-smile', skinColor, maxAniso);
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: isMetallicSkin ? 0.28 : 0.55,
      metalness: isMetallicSkin ? 0.6 : 0.02,
      emissive: faceItem?.id === 'face-laser-eyes' ? '#14532d' : '#000000',
      emissiveIntensity: faceItem?.id === 'face-laser-eyes' ? 0.45 : 0,
    });
    const headGeo = new RoundedBoxGeometry(0.84, 0.8, 0.82, 4, 0.14);
    const headMesh = new THREE.Mesh(headGeo, [
      skinMat,
      skinMat,
      skinMat,
      skinMat,
      faceMat,
      skinMat,
    ]);
    headMesh.position.set(0, 0.4, 0);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headPivot.add(headMesh);

    // Hair meshes
    const hairMat = new THREE.MeshStandardMaterial({
      color: hairColor,
      roughness: 0.55,
      metalness: hairItem?.id === 'hair-frost-flow' ? 0.35 : 0.08,
    });
    const hairAccentMat = new THREE.MeshStandardMaterial({
      color: hairAccent,
      emissive: hairItem?.id === 'hair-mohawk-cyber' || hairItem?.id === 'hair-spiky-neon' ? hairAccent : '#000000',
      emissiveIntensity: hairItem?.id === 'hair-mohawk-cyber' || hairItem?.id === 'hair-spiky-neon' ? 0.35 : 0,
      roughness: 0.38,
      metalness: 0.3,
    });

    const hairId = hairItem?.id ?? 'hair-short-crop';
    if (hairId === 'hair-short-crop') {
      const cap = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.28, 0.88, 3, 0.08), hairMat);
      cap.position.set(0, 0.72, -0.02);
      cap.castShadow = true;
      headPivot.add(cap);
      const back = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.42, 0.22, 3, 0.06), hairMat);
      back.position.set(0, 0.5, -0.35);
      headPivot.add(back);
    } else if (hairId === 'hair-classic-sweep') {
      const cap = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.3, 0.9, 3, 0.09), hairMat);
      cap.position.set(0, 0.74, 0);
      headPivot.add(cap);
      const swoop = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.24, 0.34, 3, 0.08), hairMat);
      swoop.position.set(0.18, 0.68, 0.36);
      swoop.rotation.z = -0.25;
      headPivot.add(swoop);
      const back = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.48, 0.24, 3, 0.07), hairMat);
      back.position.set(0, 0.48, -0.35);
      headPivot.add(back);
    } else if (hairId === 'hair-spiky-neon') {
      const base = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.2, 0.86, 3, 0.07), hairMat);
      base.position.set(0, 0.72, 0);
      headPivot.add(base);
      const spikeGeo = new THREE.ConeGeometry(0.18, 0.46, 5);
      const offsets: [number, number, number, number][] = [
        [0, 0.95, 0.14, -0.2],
        [-0.24, 0.92, 0.04, 0.3],
        [0.24, 0.92, 0.04, -0.3],
        [-0.18, 0.9, -0.22, 0.35],
        [0.18, 0.9, -0.22, -0.35],
      ];
      for (const [x, y, z, rz] of offsets) {
        const s = new THREE.Mesh(spikeGeo, hairAccentMat);
        s.position.set(x, y, z);
        s.rotation.z = rz;
        s.castShadow = true;
        headPivot.add(s);
      }
    } else if (hairId === 'hair-bob-rose') {
      const top = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.32, 0.94, 4, 0.12), hairMat);
      top.position.set(0, 0.72, -0.02);
      headPivot.add(top);
      for (const sx of [-0.46, 0.46]) {
        const side = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.66, 0.72, 3, 0.08), hairMat);
        side.position.set(sx, 0.42, -0.06);
        headPivot.add(side);
      }
      const back = new THREE.Mesh(new RoundedBoxGeometry(0.94, 0.66, 0.24, 3, 0.08), hairMat);
      back.position.set(0, 0.42, -0.38);
      headPivot.add(back);
    } else if (hairId === 'hair-dreads') {
      const base = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.24, 0.86, 3, 0.08), hairMat);
      base.position.set(0, 0.72, -0.02);
      headPivot.add(base);
      const locGeo = new THREE.CylinderGeometry(0.065, 0.06, 0.62, 8);
      const cuffGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.08, 8);
      for (let i = -3; i <= 3; i++) {
        const loc = new THREE.Mesh(locGeo, hairMat);
        loc.position.set(i * 0.12, 0.42, -0.34);
        headPivot.add(loc);
        if (i % 2 === 0) {
          const cuff = new THREE.Mesh(cuffGeo, hairAccentMat);
          cuff.position.set(i * 0.12, 0.22, -0.34);
          headPivot.add(cuff);
        }
      }
    } else if (hairId === 'hair-mohawk-cyber') {
      for (let i = 0; i < 4; i++) {
        const fin = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.42 - i * 0.04, 0.24, 2, 0.05), hairAccentMat);
        fin.position.set(0, 0.9 - i * 0.02, 0.28 - i * 0.22);
        fin.rotation.x = 0.2;
        headPivot.add(fin);
      }
    } else if (hairId === 'hair-frost-flow') {
      const cap = new THREE.Mesh(new RoundedBoxGeometry(0.94, 0.34, 0.92, 4, 0.11), hairMat);
      cap.position.set(0, 0.74, -0.04);
      headPivot.add(cap);
      for (const sx of [-0.3, 0, 0.3]) {
        const plume = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.6, 0.45, 3, 0.08), hairAccentMat);
        plume.position.set(sx, 0.6, -0.44);
        plume.rotation.x = -0.35;
        headPivot.add(plume);
      }
    }

    // Accessories
    haloRef = null;
    wingsRef = null;
    const accId = accItem?.id ?? 'acc-none';
    if (accId === 'acc-beanie') {
      const beanieMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.88 });
      const cuffMat = new THREE.MeshStandardMaterial({ color: '#fdba74', roughness: 0.92 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.51, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), beanieMat);
      dome.position.set(0, 0.64, 0);
      dome.scale.set(1, 0.92, 1);
      headPivot.add(dome);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.085, 10, 28), cuffMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.66, 0);
      headPivot.add(cuff);
    } else if (accId === 'acc-shades') {
      const rimMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.92, roughness: 0.18 });
      const lensMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.8, roughness: 0.12 });
      for (const sx of [-0.19, 0.19]) {
        const lens = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.18, 0.05, 2, 0.02), lensMat);
        lens.position.set(sx, 0.45, 0.43);
        headPivot.add(lens);
        const rim = new THREE.Mesh(new RoundedBoxGeometry(0.31, 0.21, 0.03, 2, 0.02), rimMat);
        rim.position.set(sx, 0.45, 0.415);
        headPivot.add(rim);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.04), rimMat);
      bridge.position.set(0, 0.48, 0.43);
      headPivot.add(bridge);
    } else if (accId === 'acc-headphones') {
      const bandMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4, metalness: 0.5 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: '#9cfc33',
        emissive: '#65a30d',
        emissiveIntensity: 0.75,
        roughness: 0.25,
      });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.055, 10, 28, Math.PI), bandMat);
      band.position.set(0, 0.46, 0);
      headPivot.add(band);
      for (const sx of [-0.47, 0.47]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 20), bandMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sx, 0.42, 0);
        headPivot.add(cup);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 20), glowMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(sx + (sx > 0 ? 0.075 : -0.075), 0.42, 0);
        headPivot.add(ring);
      }
    } else if (accId === 'acc-horns') {
      const hornMat = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#7f1d1d',
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.35,
      });
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.46, 12), hornMat);
        horn.position.set(sx * 0.34, 0.92, 0.04);
        horn.rotation.z = sx * -0.45;
        horn.rotation.x = 0.25;
        headPivot.add(horn);
      }
    } else if (accId === 'acc-halo') {
      const haloMat = new THREE.MeshStandardMaterial({
        color: '#fde047',
        emissive: '#4ade80',
        emissiveIntensity: 0.7,
        metalness: 0.85,
        roughness: 0.2,
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 12, 36), haloMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 1.08, 0);
      headPivot.add(halo);
      haloRef = halo;
    } else if (accId === 'acc-crown') {
      const goldMat = new THREE.MeshStandardMaterial({
        color: '#facc15',
        metalness: 0.95,
        roughness: 0.16,
      });
      const gemMat = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#7e22ce',
        emissiveIntensity: 0.65,
        roughness: 0.15,
      });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.36, 0.22, 16), goldMat);
      band.position.set(0, 0.88, 0);
      headPivot.add(band);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), goldMat);
        tip.position.set(Math.cos(a) * 0.35, 1.05, Math.sin(a) * 0.35);
        headPivot.add(tip);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), gemMat);
        gem.position.set(Math.cos(a) * 0.39, 0.89, Math.sin(a) * 0.39);
        headPivot.add(gem);
      }
    } else if (accId === 'acc-backpack') {
      const packMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.32 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });
      const body = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.78, 0.28, 3, 0.05), packMat);
      body.position.set(0, 1.56, -0.38);
      g.add(body);
      for (const sx of [-0.22, 0.22]) {
        const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.56, 14), packMat);
        thruster.position.set(sx, 1.48, -0.5);
        g.add(thruster);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 10), glowMat);
        flame.rotation.x = Math.PI;
        flame.position.set(sx, 1.08, -0.5);
        g.add(flame);
      }
    } else if (accId === 'acc-wings') {
      const wings = new THREE.Group();
      wings.position.set(0, 1.66, -0.3);
      const wingMat = new THREE.MeshStandardMaterial({
        color: '#a855f7',
        emissive: '#3b0764',
        emissiveIntensity: 0.55,
        roughness: 0.22,
        metalness: 0.5,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 0.65,
        roughness: 0.2,
      });
      for (const sx of [-1, 1]) {
        const sideGroup = new THREE.Group();
        const blade1 = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.22, 0.08, 2, 0.03), wingMat);
        blade1.position.set(sx * 0.66, 0.34, -0.1);
        blade1.rotation.z = sx * 0.35;
        sideGroup.add(blade1);
        const blade2 = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.18, 0.07, 2, 0.03), trimMat);
        blade2.position.set(sx * 0.56, 0.05, -0.12);
        blade2.rotation.z = sx * 0.12;
        sideGroup.add(blade2);
        const blade3 = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.14, 0.06, 2, 0.02), wingMat);
        blade3.position.set(sx * 0.44, -0.2, -0.14);
        blade3.rotation.z = sx * -0.18;
        sideGroup.add(blade3);
        wings.add(sideGroup);
      }
      g.add(wings);
      wingsRef = wings;
    }

    g.add(headPivot);
    currentAvatar = g;
    avatarRoot.add(g);
  };

  buildAvatar(initialConfig);

  const onControlStart = () => {
    resettingCam = false;
  };
  controls.addEventListener('start', onControlStart);

  const onResize = () => {
    if (disposed) return;
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(container);

  const clock = new THREE.Clock();
  let elapsedTotal = 0;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function tick() {
    if (disposed) return;
    const delta = Math.min(0.05, clock.getDelta());
    elapsedTotal += delta;

    // Gentle idle animation
    if (avatarRoot) {
      if (turntableEnabled) {
        avatarRoot.rotation.y += delta * 0.35;
      }
      avatarRoot.position.y = Math.sin(elapsedTotal * 2.0) * 0.025;
    }
    if (headPivot) {
      headPivot.rotation.y = Math.sin(elapsedTotal * 1.1) * 0.08;
      headPivot.rotation.z = Math.sin(elapsedTotal * 0.8) * 0.02;
    }
    if (leftArmPivot && rightArmPivot) {
      leftArmPivot.rotation.x = Math.sin(elapsedTotal * 1.8) * 0.09;
      rightArmPivot.rotation.x = -Math.sin(elapsedTotal * 1.8) * 0.09;
    }
    if (haloRef) {
      haloRef.position.y = 1.08 + Math.sin(elapsedTotal * 3.0) * 0.04;
      haloRef.rotation.z += delta * 0.8;
    }
    if (wingsRef) {
      const flap = Math.sin(elapsedTotal * 2.5) * 0.1;
      wingsRef.children[0].rotation.y = flap;
      wingsRef.children[1].rotation.y = -flap;
    }

    if (resettingCam) {
      const k = 1 - Math.exp(-8 * delta);
      camera.position.lerp(defaultCamPos, k);
      controls.target.lerp(defaultTarget, k);
      if (camera.position.distanceTo(defaultCamPos) < 0.02) {
        resettingCam = false;
      }
    }

    controls.update();
    renderer.render(scene, camera);

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  tick();

  return {
    updateConfig(cfg: AvatarConfig3D) {
      buildAvatar(cfg);
      if (isSoftwareGl) renderer.render(scene, camera);
    },
    resetCamera() {
      resettingCam = true;
      avatarRoot.rotation.y = 0;
    },
    setTurntable(enabled: boolean) {
      turntableEnabled = enabled;
    },
    captureSnapshot() {
      const prevRot = avatarRoot.rotation.y;
      const prevPos = camera.position.clone();
      const prevTarget = controls.target.clone();
      avatarRoot.rotation.y = 0.22;
      camera.position.set(0.35, 2.55, 2.55);
      controls.target.set(0, 2.38, 0);
      controls.update();
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      avatarRoot.rotation.y = prevRot;
      camera.position.copy(prevPos);
      controls.target.copy(prevTarget);
      controls.update();
      renderer.render(scene, camera);
      return dataUrl;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      if (currentAvatar) {
        disposeGroupResources(currentAvatar);
      }
      disposeGroupResources(pedestalGroup);
      envTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

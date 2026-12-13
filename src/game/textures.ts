import * as THREE from 'three';

export interface ProceduralTextureSet {
  groundForest: THREE.CanvasTexture;
  groundAsylum: THREE.CanvasTexture;
  woodPlanks: THREE.CanvasTexture;
  rustMetal: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Forest/Campground organic ground texture
  const [gfCanvas, gfCtx] = makeCanvas(256);
  gfCtx.fillStyle = '#1f2b1d';
  gfCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 3.5;
    gfCtx.fillStyle = Math.random() > 0.45 ? '#2b3a26' : '#161e14';
    gfCtx.globalAlpha = 0.28 + Math.random() * 0.25;
    gfCtx.fillRect(x, y, r, r);
  }
  gfCtx.globalAlpha = 1;
  const groundForest = finalizeTexture(gfCanvas, maxAniso, 26, 26, true);

  // 2. Asylum cracked concrete tile ground
  const [gaCanvas, gaCtx] = makeCanvas(256);
  gaCtx.fillStyle = '#292d36';
  gaCtx.fillRect(0, 0, 256, 256);
  gaCtx.strokeStyle = '#1b1e25';
  gaCtx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    gaCtx.beginPath();
    gaCtx.moveTo(i, 0);
    gaCtx.lineTo(i, 256);
    gaCtx.stroke();
    gaCtx.beginPath();
    gaCtx.moveTo(0, i);
    gaCtx.lineTo(256, i);
    gaCtx.stroke();
  }
  for (let i = 0; i < 700; i++) {
    gaCtx.fillStyle = Math.random() > 0.5 ? '#353a46' : '#1d2027';
    gaCtx.globalAlpha = 0.22;
    gaCtx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  gaCtx.globalAlpha = 1;
  const groundAsylum = finalizeTexture(gaCanvas, maxAniso, 28, 28, true);

  // 3. Weathered wood planks
  const [wCanvas, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#4e3522';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wCtx.fillStyle = (y / 32) % 2 === 0 ? '#5a3d27' : '#442d1c';
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = '#24160d';
    wCtx.fillRect(0, y + 30, 256, 2);
    for (let g = 0; g < 18; g++) {
      wCtx.fillStyle = '#332012';
      wCtx.globalAlpha = 0.25;
      wCtx.fillRect(Math.random() * 220, y + Math.random() * 26, 24 + Math.random() * 40, 2);
    }
    wCtx.globalAlpha = 1;
  }
  const woodPlanks = finalizeTexture(wCanvas, maxAniso, 2, 2, true);

  // 4. Rusted industrial metal
  const [mCanvas, mCtx] = makeCanvas(256);
  mCtx.fillStyle = '#3c434d';
  mCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    mCtx.fillStyle = Math.random() > 0.65 ? '#6d442d' : '#2d333b';
    mCtx.globalAlpha = 0.3;
    mCtx.beginPath();
    mCtx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 0, Math.PI * 2);
    mCtx.fill();
  }
  mCtx.globalAlpha = 1;
  const rustMetal = finalizeTexture(mCanvas, maxAniso, 1, 1, true);

  // 5. Concrete wall
  const [cCanvas, cCtx] = makeCanvas(256);
  cCtx.fillStyle = '#484d56';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    cCtx.fillStyle = Math.random() > 0.5 ? '#595f6a' : '#373b42';
    cCtx.globalAlpha = 0.22;
    cCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  cCtx.globalAlpha = 1;
  const concrete = finalizeTexture(cCanvas, maxAniso, 2, 2, true);

  // 6. Soft radial contact shadow
  const [sCanvas, sCtx] = makeCanvas(128);
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(sCanvas, maxAniso, 1, 1, true);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  return {
    groundForest,
    groundAsylum,
    woodPlanks,
    rustMetal,
    concrete,
    contactShadow,
    dispose: () => {
      groundForest.dispose();
      groundAsylum.dispose();
      woodPlanks.dispose();
      rustMetal.dispose();
      concrete.dispose();
      contactShadow.dispose();
    },
  };
}

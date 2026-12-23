import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTerrainDetailTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(101);

  ctx.fillStyle = '#d8e0d2';
  ctx.fillRect(0, 0, size, size);

  // Fine organic grain & subtle clover speckles
  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.8 + rng() * 2.2;
    const shade = 195 + Math.floor((rng() - 0.5) * 70);
    ctx.fillStyle = `rgba(${shade - 6}, ${shade + 4}, ${shade - 10}, ${0.22 + rng() * 0.25})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft grass stroke hints
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 450; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 6, y - 4 - rng() * 6);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAncientStoneTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(307);

  ctx.fillStyle = '#b4b1a6';
  ctx.fillRect(0, 0, size, size);

  // Block courses
  ctx.strokeStyle = 'rgba(60, 58, 52, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = offset; x < size; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }

  // Weathering & moss speckles
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const isMoss = rng() < 0.14;
    if (isMoss) {
      ctx.fillStyle = `rgba(92, 128, 76, ${0.14 + rng() * 0.18})`;
    } else {
      const v = 130 + Math.floor((rng() - 0.5) * 90);
      ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 8}, ${0.16 + rng() * 0.22})`;
    }
    ctx.fillRect(x, y, 2 + rng() * 4, 2 + rng() * 3);
  }

  // Faint gold carved glyph lines
  ctx.strokeStyle = 'rgba(186, 160, 96, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(16, 16, size - 32, size - 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBronzeMetalTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(887);

  ctx.fillStyle = '#5c5548';
  ctx.fillRect(0, 0, size, size);

  // Brushed horizontal streaks
  for (let i = 0; i < 800; i++) {
    const y = rng() * size;
    const v = 70 + Math.floor(rng() * 75);
    ctx.fillStyle = `rgba(${v + 18}, ${v + 8}, ${v - 12}, 0.16)`;
    ctx.fillRect(0, y, size, 1 + rng() * 2);
  }

  // Panel seams
  ctx.strokeStyle = 'rgba(20, 18, 16, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, size - 16, size - 16);
  ctx.beginPath();
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftGlowTexture(inner = '#ffffff', mid = 'rgba(130,220,255,0.55)') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLeafClusterTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(419);

  for (let i = 0; i < 65; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * 42;
    const x = size / 2 + Math.cos(a) * d;
    const y = size / 2 + Math.sin(a) * d;
    const r = 8 + rng() * 14;
    const g = 120 + Math.floor(rng() * 75);
    ctx.fillStyle = `rgba(${50 + Math.floor(rng() * 35)}, ${g}, ${38 + Math.floor(rng() * 26)}, 0.92)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

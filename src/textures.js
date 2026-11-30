import * as THREE from 'three';

// Tiny seeded RNG so the house always looks the same
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(size, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function speckle(g, s, r, n, alpha) {
  for (let i = 0; i < n; i++) {
    const v = r() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
  }
}

export function makeMaterials() {
  const r = rng(7);

  const wallTex = canvasTex(256, (g, s) => {
    g.fillStyle = '#8a7a66';
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 32) {
      g.fillStyle = 'rgba(60,40,30,0.18)';
      g.fillRect(x, 0, 16, s);
    }
    // grime streaks
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(20,15,10,${0.03 + r() * 0.05})`;
      g.fillRect(r() * s, 0, 1 + r() * 3, s);
    }
    speckle(g, s, r, 1500, 0.25);
  });

  const woodTex = canvasTex(256, (g, s) => {
    g.fillStyle = '#5a3d27';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.22})`;
      g.fillRect(0, y, s, 32);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(0, y, s, 2);
      // grain
      for (let i = 0; i < 6; i++) {
        g.fillStyle = `rgba(255,220,180,${0.03 + r() * 0.05})`;
        g.fillRect(0, y + 4 + r() * 24, s, 1);
      }
      // plank end seam
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(r() * s, y, 2, 32);
    }
    speckle(g, s, r, 600, 0.2);
  });

  const ceilTex = canvasTex(128, (g, s) => {
    g.fillStyle = '#9a9488';
    g.fillRect(0, 0, s, s);
    speckle(g, s, r, 800, 0.3);
  });

  const tints = [0xb8a58c, 0xa8b8a0, 0xb0a0b8, 0xb8a0a0, 0x9fb0b8];
  const walls = tints.map(
    (c) => new THREE.MeshStandardMaterial({ map: wallTex, color: c, roughness: 0.95 })
  );
  const floor = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.7 });
  const ceil = new THREE.MeshStandardMaterial({ map: ceilTex, color: 0xbbbbbb, roughness: 1 });
  const slabSide = new THREE.MeshStandardMaterial({ color: 0x2a211a, roughness: 1 });
  const stair = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8a6a50, roughness: 0.8 });

  const cache = new Map();
  const color = (hex) => {
    if (!cache.has(hex)) {
      cache.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85 }));
    }
    return cache.get(hex);
  };

  return { walls, floor, ceil, slabSide, stair, color };
}

// Creepy old-lady portrait for the picture on floor 4
export function makePortraitTexture() {
  return canvasTex(
    256,
    (g, s) => {
      const bg = g.createLinearGradient(0, 0, 0, s);
      bg.addColorStop(0, '#2a1c12');
      bg.addColorStop(1, '#0e0905');
      g.fillStyle = bg;
      g.fillRect(0, 0, s, s);
      // shoulders / dress
      g.fillStyle = '#1b1315';
      g.beginPath();
      g.ellipse(128, 262, 110, 80, 0, 0, Math.PI * 2);
      g.fill();
      // neck
      g.fillStyle = '#b79c82';
      g.fillRect(112, 170, 32, 40);
      // hair bun
      g.fillStyle = '#c9c9c9';
      g.beginPath();
      g.arc(128, 52, 24, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(128, 104, 62, 60, 0, 0, Math.PI * 2);
      g.fill();
      // face (tall, so it reads long on the stretched plane)
      g.fillStyle = '#cdb396';
      g.beginPath();
      g.ellipse(128, 124, 46, 58, 0, 0, Math.PI * 2);
      g.fill();
      // eyes
      g.fillStyle = '#0a0606';
      g.beginPath();
      g.ellipse(108, 116, 9, 6, 0, 0, Math.PI * 2);
      g.ellipse(148, 116, 9, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(106, 114, 3, 2);
      g.fillRect(146, 114, 3, 2);
      // brows, nose, mouth
      g.strokeStyle = '#6b6b6b';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(96, 102);
      g.lineTo(120, 106);
      g.moveTo(160, 102);
      g.lineTo(136, 106);
      g.stroke();
      g.strokeStyle = '#8f735c';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(128, 120);
      g.lineTo(122, 146);
      g.lineTo(132, 148);
      g.stroke();
      g.strokeStyle = '#5a2b2b';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(112, 166);
      g.quadraticCurveTo(128, 160, 144, 166);
      g.stroke();
    },
    false
  );
}

// Red patterned rug for floor 2
export function makeRugTexture() {
  return canvasTex(
    256,
    (g, s) => {
      g.fillStyle = '#6e1a1a';
      g.fillRect(0, 0, s, s);
      g.strokeStyle = '#d4b46a';
      g.lineWidth = 6;
      g.strokeRect(14, 14, s - 28, s - 28);
      g.lineWidth = 2;
      g.strokeRect(28, 28, s - 56, s - 56);
      // diamond
      g.fillStyle = '#2d0d0d';
      g.beginPath();
      g.moveTo(s / 2, 52);
      g.lineTo(s - 52, s / 2);
      g.lineTo(s / 2, s - 52);
      g.lineTo(52, s / 2);
      g.closePath();
      g.fill();
      g.strokeStyle = '#d4b46a';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#d4b46a';
      g.beginPath();
      g.arc(s / 2, s / 2, 14, 0, Math.PI * 2);
      g.fill();
    },
    false
  );
}

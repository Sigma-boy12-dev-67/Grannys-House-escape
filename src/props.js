import { ROOMS, ROOM_W, ROOM_D, WALL_T, STAIRS, ROOM_NAMES, FLOORS, floorY } from './constants.js';
import { rng } from './textures.js';

// Each part: [dx, dz, w, d, y, h, colour]. dz < 0 is toward the wall behind the prop.
const books = (y) => {
  const cols = [0x6b2a2a, 0x2a4a6b, 0x3f5a2a, 0x7a6a2a, 0x4a2a5a];
  const out = [];
  for (let i = 0; i < 5; i++) {
    out.push([-0.7 + i * 0.35, 0.03, 0.3, 0.3, y, 0.38, cols[i]]);
  }
  return out;
};

const TYPES = {
  bed: {
    w: 1.5, d: 2.2, h: 1.0,
    parts: [
      [0, 0, 1.5, 2.1, 0, 0.35, 0x4b2e1c],
      [0, 0.05, 1.35, 1.9, 0.35, 0.2, 0xb9b2a2],
      [0, -0.75, 0.9, 0.4, 0.55, 0.12, 0xe6e2d8],
      [0, -1.05, 1.5, 0.1, 0, 1.0, 0x3a2315]
    ]
  },
  wardrobe: {
    w: 1.5, d: 0.7, h: 2.3,
    parts: [
      [0, 0, 1.5, 0.7, 0, 2.3, 0x3b2a1c],
      [-0.37, 0.36, 0.7, 0.02, 0.1, 2.1, 0x2a1d12],
      [0.37, 0.36, 0.7, 0.02, 0.1, 2.1, 0x2a1d12],
      [-0.07, 0.37, 0.04, 0.06, 1.1, 0.2, 0xb89a50],
      [0.07, 0.37, 0.04, 0.06, 1.1, 0.2, 0xb89a50]
    ]
  },
  table: {
    w: 1.4, d: 0.8, h: 0.8,
    parts: [
      [0, 0, 1.4, 0.8, 0.72, 0.08, 0x5a3d27],
      [-0.6, -0.3, 0.08, 0.08, 0, 0.72, 0x3a2615],
      [0.6, -0.3, 0.08, 0.08, 0, 0.72, 0x3a2615],
      [-0.6, 0.3, 0.08, 0.08, 0, 0.72, 0x3a2615],
      [0.6, 0.3, 0.08, 0.08, 0, 0.72, 0x3a2615]
    ]
  },
  bookshelf: {
    w: 1.8, d: 0.4, h: 2.1,
    parts: [
      [0, 0, 1.8, 0.4, 0, 2.1, 0x4a3220],
      [0, 0.05, 1.65, 0.3, 0.05, 0.02, 0x2a1c10],
      ...books(0.1),
      ...books(0.75),
      ...books(1.4)
    ]
  },
  crate: {
    w: 0.9, d: 0.9, h: 1.5,
    parts: [
      [0, 0, 0.9, 0.9, 0, 0.9, 0x6b5334],
      [0.1, 0, 0.7, 0.7, 0.9, 0.6, 0x5c4630]
    ]
  },
  sofa: {
    w: 2.0, d: 0.9, h: 0.95,
    parts: [
      [0, 0, 2.0, 0.9, 0, 0.45, 0x5a2e3a],
      [0, -0.35, 2.0, 0.2, 0.45, 0.5, 0x5a2e3a],
      [-0.9, 0, 0.2, 0.9, 0.45, 0.3, 0x4a2430],
      [0.9, 0, 0.2, 0.9, 0.45, 0.3, 0x4a2430]
    ]
  },
  cabinet: {
    w: 1.2, d: 0.5, h: 1.0,
    parts: [
      [0, 0, 1.2, 0.5, 0, 1.0, 0x45301f],
      [0, 0.26, 1.1, 0.02, 0.1, 0.8, 0x2f2014],
      [0, 0.27, 0.04, 0.05, 0.6, 0.12, 0xb89a50]
    ]
  },
  counter: {
    w: 2.0, d: 0.6, h: 0.96,
    parts: [
      [0, 0, 2.0, 0.6, 0, 0.9, 0x7d7d78],
      [0, 0, 2.05, 0.65, 0.9, 0.06, 0x3a3a3a]
    ]
  },
  tub: {
    w: 1.7, d: 0.8, h: 0.62,
    parts: [
      [0, 0, 1.7, 0.8, 0, 0.6, 0xd8d8d2],
      [0, 0, 1.5, 0.6, 0.5, 0.12, 0x8aa0a8]
    ]
  }
};

function poolFor(name) {
  const n = name.toLowerCase();
  if (n.includes('bed')) return ['bed', 'wardrobe', 'cabinet'];
  if (n.includes('nursery')) return ['crate', 'cabinet', 'bed'];
  if (n.includes('library')) return ['bookshelf', 'bookshelf', 'table'];
  if (n.includes('study')) return ['table', 'bookshelf', 'cabinet'];
  if (n.includes('kitchen')) return ['counter', 'table', 'counter'];
  if (n.includes('bath')) return ['tub', 'cabinet'];
  if (n.includes('dining')) return ['table', 'cabinet'];
  if (n.includes('sofa') || n.includes('sitting') || n.includes('music') || n.includes('play') || n.includes('guest')) {
    return ['sofa', 'cabinet', 'table'];
  }
  if (n.includes('gallery') || n.includes('hall')) return ['cabinet', 'table'];
  return ['crate', 'cabinet', 'crate', 'wardrobe']; // garage, pantry, storage, laundry...
}

export function buildProps(world) {
  const rnd = rng(1234);
  // Keep the north wall free in rooms that hold a staircase (top or landing).
  const stairRooms = new Set();
  for (const s of STAIRS) {
    stairRooms.add(`${s.from}:${s.room}`);
    stairRooms.add(`${s.from - 1}:${s.room}`);
  }

  const allowed = (f, i, slot) => {
    if (slot.side === 'N' && stairRooms.has(`${f}:${i}`)) return false;
    if (f === 0 && i === 2 && slot.side === 'S') return false; // front door area
    if (f === 3 && i === 3 && slot.side === 'N') return false; // portrait wall
    if (f === 2 && i === 1 && slot.side === 'N') return false; // hidden closet
    return true;
  };

  for (let f = 0; f < FLOORS; f++) {
    for (let i = 0; i < ROOMS; i++) {
      const rx = i * ROOM_W;
      const pool = poolFor(ROOM_NAMES[f][i]);
      const slots = [];
      for (const side of ['S', 'N']) {
        for (const sx of [2.6, 7.4]) slots.push({ side, x: rx + sx });
      }
      // shuffle
      for (let k = slots.length - 1; k > 0; k--) {
        const j = Math.floor(rnd() * (k + 1));
        [slots[k], slots[j]] = [slots[j], slots[k]];
      }
      let placed = 0;
      for (const slot of slots) {
        if (placed >= 3) break;
        if (!allowed(f, i, slot)) continue;
        const type = pool[Math.floor(rnd() * pool.length)];
        placeProp(world, f, TYPES[type], slot);
        placed++;
      }
    }
  }
}

function placeProp(world, f, def, slot) {
  const dir = slot.side === 'S' ? 1 : -1;
  const cz =
    slot.side === 'S'
      ? WALL_T / 2 + 0.05 + def.d / 2
      : ROOM_D - WALL_T / 2 - 0.05 - def.d / 2;
  const base = floorY(f);
  for (const [dx, dz, w, d, y, h, hex] of def.parts) {
    const px = slot.x + dx;
    const pz = cz + dz * dir;
    world.solid(
      f, px - w / 2, px + w / 2, base + y, base + y + h, pz - d / 2, pz + d / 2,
      world.color(hex), { collide: false }
    );
  }
  world.addCollider(
    slot.x - def.w / 2, slot.x + def.w / 2, base, base + def.h,
    cz - def.d / 2, cz + def.d / 2, 'prop'
  );
}
